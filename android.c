// Android carries Linux's name in Blood, so programs for both have these functions. On Android they call Ble.java.
#include <stdint.h>
#ifdef __ANDROID__
#include <jni.h>
#include <pthread.h>
#include <string.h>

static JavaVM *vm;
static jclass ble;
static jmethodID call;
static pthread_key_t attached;

static void detach(void *env) { (*vm)->DetachCurrentThread(vm); }

// Classes of the app can only be looked up here. An app with a JNI_OnLoad of its own calls this from it.
__attribute__((visibility("default"))) jint ble_android_load(JavaVM *machine) {
  JNIEnv *env;
  if ((*machine)->GetEnv(machine, (void **)&env, JNI_VERSION_1_6) != JNI_OK) return JNI_ERR;
  jclass found = (*env)->FindClass(env, "blood/bleed/Ble");
  if (!found) return JNI_ERR; // Java reports the missing class
  call = (*env)->GetStaticMethodID(env, found, "call", "(IJJZ[B)[B");
  if (!call || pthread_key_create(&attached, detach)) return JNI_ERR;
  ble = (*env)->NewGlobalRef(env, found);
  vm = machine;
  return JNI_VERSION_1_6;
}
__attribute__((weak, visibility("default"))) jint JNI_OnLoad(JavaVM *machine, void *unused) { return ble_android_load(machine); }

int32_t ble_android_here(void) { return 1; }

// Calls Ble.call and answers how much of `out` it filled, or -1 without an app around it.
int64_t ble_android_call(int32_t what, uint64_t device, uint64_t attribute, int32_t on, const char *data, uint64_t n, char *out, uint64_t room) {
  JNIEnv *env;
  if (!vm) return -1;
  if ((*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK) {
    // A thread that Java does not know yet. Android insists that it is detached before it ends.
    if ((*vm)->AttachCurrentThread(vm, (void *)&env, NULL) != JNI_OK) return -1;
    pthread_setspecific(attached, env);
  }
  int64_t size = -1;
  jbyteArray sent = (*env)->NewByteArray(env, (jsize)n), got = NULL;
  if (sent) {
    (*env)->SetByteArrayRegion(env, sent, 0, (jsize)n, (const jbyte *)data);
    got = (*env)->CallStaticObjectMethod(env, ble, call, (jint)what, (jlong)device, (jlong)attribute, (jboolean)(on != 0), sent);
  }
  if ((*env)->ExceptionCheck(env)) (*env)->ExceptionClear(env); // out of memory: all else Ble.call catches
  else if (got) {
    size = (*env)->GetArrayLength(env, got);
    if ((uint64_t)size > room) size = (int64_t)room;
    (*env)->GetByteArrayRegion(env, got, 0, (jsize)size, (jbyte *)out);
  }
  if (got) (*env)->DeleteLocalRef(env, got);
  if (sent) (*env)->DeleteLocalRef(env, sent);
  return size;
}
#elif defined(__linux__)
int32_t ble_android_here(void) { return 0; }
int64_t ble_android_call(int32_t what, uint64_t device, uint64_t attribute, int32_t on, const char *data, uint64_t n, char *out, uint64_t room) { return -1; }
#endif
