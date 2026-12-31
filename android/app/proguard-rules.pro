# Keep app entry points, WebView bridges, JNI bindings, and widgets intact under R8
-keep class com.spotifybrowser.app.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,JavascriptInterface
-keepclassmembers class * implements java.io.Serializable { *; }
-dontwarn androidx.**
-dontwarn org.jetbrains.**
