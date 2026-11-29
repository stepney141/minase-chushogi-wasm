#![cfg(target_arch = "wasm32")]

use std::{fmt, num::NonZeroUsize, time::Duration};

use minase::{
    eval::nnue::{NetworkFile, decode_network_file},
    search::{
        HistoryTables, SearchClock, SearchLimits, SearchSnapshot, TranspositionTable,
        search_on_current_thread,
    },
};
use minase_core::{
    Game, Rules,
    notation::{sfen::parse_extended_sfen, usi},
    rules::parse_rule_set,
};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = performance, js_name = now)]
    fn now_ms() -> f64;
}

struct BrowserClock {
    start_ms: f64,
}

impl SearchClock for BrowserClock {
    fn elapsed(&self) -> Duration {
        Duration::from_secs_f64((now_ms() - self.start_ms) / 1_000.0)
    }
}

#[derive(Debug)]
enum InputError {
    InvalidSha256,
    Sha256Mismatch,
    InvalidUnsignedInteger(&'static str),
}

impl fmt::Display for InputError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidSha256 => f.write_str("expected SHA-256 must contain 64 hex digits"),
            Self::Sha256Mismatch => f.write_str("NNUE file SHA-256 does not match the expected digest"),
            Self::InvalidUnsignedInteger(field) => write!(f, "{field} must be a 32-bit unsigned integer"),
        }
    }
}

impl std::error::Error for InputError {}

fn parse_sha256(hex: &str) -> Result<[u8; 32], InputError> {
    let digits = hex.as_bytes();
    let mut digest = [0; 32];
    if digits.len() != 2 * digest.len() {
        return Err(InputError::InvalidSha256);
    }
    for (byte, pair) in digest.iter_mut().zip(digits.chunks_exact(2)) {
        let high = char::from(pair[0]).to_digit(16).ok_or(InputError::InvalidSha256)?;
        let low = char::from(pair[1]).to_digit(16).ok_or(InputError::InvalidSha256)?;
        *byte = (high << 4 | low) as u8;
    }
    Ok(digest)
}

// wasm-bindgen would coerce a JS number passed directly as u32, truncating or wrapping it.
fn unsigned_integer(value: f64, field: &'static str) -> Result<u32, InputError> {
    if (0.0..=f64::from(u32::MAX)).contains(&value) && value.fract() == 0.0 {
        Ok(value as u32)
    } else {
        Err(InputError::InvalidUnsignedInteger(field))
    }
}

#[wasm_bindgen]
pub struct Engine {
    network: NetworkFile,
    histories: HistoryTables,
}

#[wasm_bindgen]
pub fn initialize(bytes: &[u8], expected_sha256: &str) -> Result<Engine, JsError> {
    let expected = parse_sha256(expected_sha256)?;
    let network = decode_network_file(bytes)?;
    if network.sha256() != &expected {
        return Err(InputError::Sha256Mismatch.into());
    }
    Ok(Engine {
        network,
        histories: HistoryTables::new(NonZeroUsize::MIN),
    })
}

#[wasm_bindgen]
impl Engine {
    pub fn search(
        &mut self,
        sfen: &str,
        rule_set: &str,
        depth: f64,
        hash_mib: f64,
    ) -> Result<SearchOutcome, JsError> {
        let limits = SearchLimits::new(Some(unsigned_integer(depth, "depth")?), None, None, None)?;
        let hash_mib = unsigned_integer(hash_mib, "transposition table MiB")? as usize;
        let rules = Rules::from_codes(&parse_rule_set(rule_set)?)?;
        let position = parse_extended_sfen(sfen, rules.moves)?.restore_position()?;
        let snapshot = SearchSnapshot::from_game(&Game::from_position(rules, position))?;
        let mut tt = TranspositionTable::new(hash_mib)?;
        let clock = BrowserClock { start_ms: now_ms() };
        let completion = search_on_current_thread(
            self.network.network().as_ref(),
            &snapshot,
            &limits,
            &mut tt,
            &mut self.histories,
            &clock,
            None,
        )?;
        let result = completion.result;
        Ok(search_outcome(
            usi::text_generated(snapshot.position(), result.best_move),
            result.score,
            result.depth,
            result.nodes,
            completion.elapsed.as_secs_f64() * 1_000.0,
        ))
    }
}

#[wasm_bindgen]
pub fn linear_memory_bytes() -> f64 {
    core::arch::wasm32::memory_size::<0>() as f64 * 65_536.0
}

#[wasm_bindgen(inline_js = "
export function search_outcome(bestMove, score, depth, nodes, elapsedMs) {
    return { bestMove, score, depth, nodes, elapsedMs };
}
")]
extern "C" {
    fn search_outcome(
        best_move: String,
        score: i32,
        depth: u32,
        nodes: u64,
        elapsed_ms: f64,
    ) -> SearchOutcome;
}

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "SearchOutcome")]
    pub type SearchOutcome;
}

#[wasm_bindgen(typescript_custom_section)]
const SEARCH_OUTCOME_TS: &str = r#"
export interface SearchOutcome {
    bestMove: string;
    score: number;
    depth: number;
    nodes: bigint;
    elapsedMs: number;
}
"#;
