# VOICEVOX Soundboard

VOICEVOXエンジンを使用したWebベースのテキスト読み上げアプリケーション

![Screenshot](./docs/screenshot.png)

## 機能

- **テキスト読み上げ**: テキストを入力してリアルタイムで音声合成
- **100種類以上のスピーカー**: 様々な声質・スタイルから選択可能
- **サウンドボード**: よく使うフレーズを保存してワンクリック再生
- **出力デバイス選択**: 音声の出力先を指定可能
- **ローカルストレージ保存**: フレーズはブラウザに永続保存

## セットアップ

### Docker Compose（推奨）

#### 開発モード（VOICEVOXエンジンのみ）

```bash
# VOICEVOXエンジンを起動
docker-compose -f docker-compose.dev.yml up -d

# Reactアプリをローカルで実行
bun run dev
```

#### 本番モード（フルスタック）

```bash
# 全サービスを起動
docker-compose -f docker-compose.prod.yml up -d
```

アプリは `http://localhost:3000` でアクセス可能

### 手動セットアップ

#### 必要なもの

1. **VOICEVOXエンジン**: [GitHub](https://github.com/VOICEVOX/voicevox_engine)からダウンロード
   - `http://localhost:50021` で起動している必要あり

2. **Bun**: [bun.sh](https://bun.sh)からインストール

#### 実行方法

```bash
# 依存関係をインストール
bun install

# 開発サーバーを起動
bun run dev
```

ブラウザで `http://localhost:3000` を開く

## 使い方

### テキスト読み上げ

1. VOICEVOXエンジンが起動していることを確認
2. テキストエリアに読み上げたいテキストを入力
3. ドロップダウンからスピーカーを選択
4. 出力デバイスを選択（任意）
5. 「Generate Speech」をクリック

### サウンドボード

1. フレーズを入力してスピーカーを選択
2. 「Add to Soundboard」をクリックして保存
3. 保存したフレーズボタンをクリックして即座に再生
4. ×ボタンで削除

## ビルド

```bash
bun run build
bun run preview
```

## トラブルシューティング

| 問題 | 解決方法 |
|------|----------|
| VOICEVOXに接続できない | エンジンがポート50021で起動しているか確認 |
| スピーカーが表示されない | エンジンの初期化を待ってページを更新 |
| 音声デバイスが表示されない | ブラウザの権限を許可 |
| 音声デバイスが変更できない | Chrome/Edgeを使用（HTTPS推奨） |

## ブラウザ対応

| ブラウザ | 対応状況 |
|----------|----------|
| Chrome/Edge | フル対応（デバイス選択含む） |
| Firefox | TTS対応、デバイス選択は制限あり |
| Safari | TTS対応、デバイス選択は非対応 |

## ライセンス

MIT
