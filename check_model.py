import tensorflow as tf

model_path = "exported_model/skin_disease_20260908_195942.tflite"

interpreter = tf.lite.Interpreter(model_path=model_path)
interpreter.allocate_tensors()

print("INPUT DETAILS:")
print(interpreter.get_input_details())

print("\nOUTPUT DETAILS:")
print(interpreter.get_output_details())