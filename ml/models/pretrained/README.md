`emotion_color.onnx` is a **modified** copy of `enet_b0_8_best_vgaf.onnx` from [EmotiEffLib](https://github.com/sb-ai-lab/EmotiEffLib) by
Andrey Savchenko, under the Apache License 2.0 in this folder. An EfficientNet-B0 that reads 224 by 224 colour faces.

Changed here: its last layer, which scored eight expressions, was replaced by two layers that score the app's seven. They were
trained on 8,836 FER2013 training photos and about 5,200 colour photos, mostly from RAF-DB. The rest of the network is unchanged.

The original was trained on AffectNet. Those photos, and RAF-DB's, are licensed for research. Check that before any
commercial use.
