# kotlinx.serialization: keep generated serializers for the layout/config model.
-keepattributes *Annotation*, InnerClasses, Signature
-keepclassmembers class me.ibrahybrid.nightfall.launcher.data.** {
    *** Companion;
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class me.ibrahybrid.nightfall.launcher.data.**$$serializer { *; }
