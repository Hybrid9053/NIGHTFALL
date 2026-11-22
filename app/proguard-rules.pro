# Anthropic SDK uses Jackson reflection on its model classes
-keep class com.anthropic.** { *; }
-keep class com.fasterxml.jackson.** { *; }
-keepattributes Signature,*Annotation*,InnerClasses,EnclosingMethod
-dontwarn com.fasterxml.jackson.**
-dontwarn org.slf4j.**
-dontwarn okhttp3.internal.**
-dontwarn java.beans.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-dontwarn com.google.errorprone.annotations.**
# SQLCipher
-keep class net.zetetic.** { *; }
-keep class kotlinx.serialization.** { *; }
# kotlinx.serialization: keep generated serializers for the layout/config model.
-keepattributes *Annotation*, InnerClasses, Signature
-keepclassmembers class me.ibrahybrid.nightfall.launcher.data.** {
    *** Companion;
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class me.ibrahybrid.nightfall.launcher.data.**$$serializer { *; }

# Optional classes referenced by the Anthropic SDK (structured-output schema generation, OpenTelemetry).
# They don't exist on Android and those code paths aren't used by NIGHTFALL.
-dontwarn com.google.auto.value.AutoValue
-dontwarn java.lang.reflect.AnnotatedParameterizedType
-dontwarn java.lang.reflect.AnnotatedType
