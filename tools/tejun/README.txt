工事手順書を作るプログラム（バックアップ）

  node tools/tejun/gen-toilet.js   … トワレ・アラウーノを作り直す
  node tools/tejun/gen-kouji.js    … IH・エコキュート・レンジフード・換気扇・照明・コンセント・アンテナを作り直す
  gen-aircon-prep.js               … エアコンに準備編を入れたときのもの（入れ済み。もう一度は動かさない）
  tejun-lib.js                     … 共通の見た目（準備編・作業編の形）

中身を直すときは gen-*.js の文を直して、上のコマンドで作り直す。
エアコンの作業編は aircon-manual.html を直接直す（ここでは作らない）。
