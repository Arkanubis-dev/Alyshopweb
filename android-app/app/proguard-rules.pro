# Conservar reglas de depuración para desofuscación en Google Play Console
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Conservar métodos expuestos al WebView vía @JavascriptInterface
-keepattributes JavascriptInterface,AnnotationDefault
-keepclassmembers class co.alyshop.app.MainActivity$AlyshopNativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Conservar servicio de notificaciones Firebase Cloud Messaging
-keep class co.alyshop.app.AlyshopMessagingService { *; }
