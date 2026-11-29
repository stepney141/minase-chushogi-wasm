# minase 中将棋

中将棋エンジン [minase](https://github.com/stepney141/minase) を WebAssembly にコンパイルし、ブラウザ内だけで動かす中将棋の対局アプリです。
現在開発中で、[GitHub Pages](https://stepney141.net/minase-chushogi-wasm/) で準備中のページを公開します。

## 手元でのビルド

Rust は `rustup` で管理し、`rust-toolchain.toml` の Rust 1.100.0 と `wasm32-unknown-unknown` を使います。
Node.js は `.node-version` に記載した 25.8.2 を使います。
リポジトリのルートで次を実行します。

```sh
rustup show
cargo install wasm-bindgen-cli --version 0.2.130 --locked
npm ci
cargo test --locked -p minase-wasm-rules
npm run build:wasm
npm run fetch:net
npm run build
npm run preview
```

`npm run fetch:net` は `net.json` に記載したリビジョンの NNUE 評価ネットを取得し、ファイル長と SHA-256 が一致した場合だけ `site/public/nets/` に保存します。
ビルドしたサイトは `site/dist/` に出力され、ブラウザは評価ネットを同じサイトから読み込みます。

[試験ページ](http://localhost:4173/minase-chushogi-wasm/probe/)を開くと、初期局面の同期探索が一度走ります。
最善手の合法性とメモリ使用量を確認し、結果を JSON としてコピーできます。

規則照会の移植元は [minase-gui の `dc03a6c`](https://github.com/stepney141/minase-gui/blob/dc03a6c52bcc2013718c8cfa150ba2613426946f/src/main.rs) です。

## ライセンス

本リポジトリのライセンスは GPL-3.0-or-later です。全文は [LICENSE](LICENSE) を参照してください。
