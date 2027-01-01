#!/usr/bin/env bash
# 直接用 Android SDK 的工具打包。用法：build.sh 版本號 [lab]。lab 是測試用，可以從電腦操作畫面
set -euo pipefail
cd "$(dirname "$0")"; CODE=${1:-1}; F=${2:-main}; W=out/work-$F; OUT=out/kuri-calendar$([ "$F" = lab ] && echo -lab || true).apk
BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | grep -E '^[0-9.]+$' | sort -V | tail -1)"; JAR="$ANDROID_HOME/platforms/android-35/android.jar"
rm -rf $W; mkdir -p $W/assets/web $W/gen $W/cls $W/dex; cp ../web/*.{html,css,js,woff2,txt} $W/assets/web/; rm $W/assets/web/sw.js
sed -i '/rel="manifest"\|rel="icon"\|apple-touch-icon/d' $W/assets/web/index.html
python3 -c "from fontTools.ttLib import TTFont as T; f = T('../web/huninn.woff2'); f.flavor = None; f.save('$W/assets/huninn.ttf')"
cp -r res $W/res; [ "$F" = lab ] && sed -i 's#<bool name="lab">false#<bool name="lab">true#' $W/res/values/values.xml
"$BT/aapt2" compile --dir $W/res -o $W/res.zip
"$BT/aapt2" link -o $W/base.apk -I "$JAR" --manifest AndroidManifest.xml -A $W/assets --java $W/gen --min-sdk-version 26 --target-sdk-version 34 --version-code "$CODE" --version-name "1.$CODE" $W/res.zip
javac -encoding UTF-8 -nowarn -source 11 -target 11 -cp "$JAR" -d $W/cls $(find java $W/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output $W/dex $(find $W/cls -name '*.class')
(cd $W/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -P 16 4 $W/base.apk $W/aligned.apk
if [ -n "${KURI_CAL_KEY:-}" ]; then
  echo "$KURI_CAL_KEY" | base64 -d > $W/key.p12; "$BT/apksigner" sign --ks $W/key.p12 --ks-pass pass:kuricalendar --out "$OUT" $W/aligned.apk; rm $W/key.p12
else
  keytool -genkeypair -keystore $W/test.p12 -storepass kuricalendar -alias test -keyalg RSA -validity 30 -dname CN=test 2>/dev/null; "$BT/apksigner" sign --ks $W/test.p12 --ks-pass pass:kuricalendar --out "$OUT" $W/aligned.apk
fi
cp $W/aligned.apk out/unsigned-$F.apk; "$BT/apksigner" verify --print-certs "$OUT" | head -2; ls -la "$OUT"
