# apk.sh [N] → compila lo nativo (una vez); si se da N, firma
cd /home/user/pingu/app-movil/android
# Gradle no mira ../js: sin esto, un cambio solo allí deja en el APK el código de antes (1688).
rm -f app/build/generated/assets/react/release/index.android.bundle
ANDROID_HOME=/opt/android-sdk NODE_ENV=production ./gradlew assembleRelease --console=plain -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64 > /tmp/gradle-n.log 2>&1; grep "^BUILD" /tmp/gradle-n.log; [ -n "$1" ] && bash /tmp/firma.sh $1
