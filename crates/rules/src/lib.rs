#[cfg(any(target_arch = "wasm32", test))]
mod queries;

#[cfg(target_arch = "wasm32")]
mod wasm {
    use super::queries;
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    pub fn destination_squares(board: &str, square: &str) -> Result<Vec<String>, JsError> {
        Ok(queries::destination_squares(board, square)?)
    }

    #[wasm_bindgen]
    pub fn position_preview(
        base: &str,
        moves: Vec<String>,
        rules: &str,
    ) -> Result<PositionPreview, JsError> {
        let tokens = moves.iter().flat_map(|text| text.split_ascii_whitespace());
        let preview = queries::position_preview(base, tokens, rules)?;
        Ok(preview_object(preview.sfen, preview.boards))
    }

    #[wasm_bindgen(inline_js = "
export function preview_object(sfen, boards) {
    return { sfen, boards };
}
")]
    extern "C" {
        fn preview_object(sfen: String, boards: Vec<String>) -> PositionPreview;
    }

    #[wasm_bindgen]
    extern "C" {
        #[wasm_bindgen(typescript_type = "PositionPreview")]
        pub type PositionPreview;
    }

    #[wasm_bindgen(typescript_custom_section)]
    const POSITION_PREVIEW_TS: &str = r#"
export interface PositionPreview {
    sfen: string;
    boards: string[];
}
"#;
}
