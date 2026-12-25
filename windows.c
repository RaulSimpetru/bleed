// What Blood lets no shared package do: call a method of a Windows (COM) object, and be such an object. And to
// hand records from thread to thread.
#include <winsock2.h>
#include <windows.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

// Calls method `slot` with `n` arguments and then `out`: a WinRT method's result comes last. Arguments that the method
// does not have do no harm in the x64 calling convention.
int32_t ble_win_call(void *o, uint32_t slot, uint32_t n, uint64_t a, uint64_t b, void *out) {
  uint64_t x[3] = {a, b, 0};
  x[n] = (uint64_t)out;
  return ((int32_t(*)(void *, uint64_t, uint64_t, uint64_t))(*(void ***)o)[slot])(o, x[0], x[1], x[2]);
}

typedef void (*Callback)(uint64_t to, uint64_t kind, uint64_t device, uint64_t attribute, void *a, uint64_t b);
typedef struct { void **methods; volatile LONG count; GUID id; uint64_t to, kind, device, attribute; Callback call; } Handler;

static const GUID UNKNOWN = {0, 0, 0, {0xC0, 0, 0, 0, 0, 0, 0, 0x46}};
static const GUID AGILE = {0x94ea2b94, 0xe9cc, 0x49e0, {0xc0, 0xff, 0xee, 0x64, 0xca, 0x8f, 0x5b, 0x90}}; // callable from any thread
static ULONG add(Handler *h) { return InterlockedIncrement(&h->count); }
static ULONG drop(Handler *h) {
  LONG n = InterlockedDecrement(&h->count);
  if (!n) free(h);
  return n;
}
static HRESULT ask(Handler *h, const GUID *id, void **out) {
  int ours = !memcmp(id, &UNKNOWN, 16) || !memcmp(id, &AGILE, 16) || !memcmp(id, &h->id, 16);
  *out = ours ? h : NULL;
  if (ours) add(h);
  return ours ? S_OK : E_NOINTERFACE;
}
static HRESULT invoke(Handler *h, void *a, uint64_t b) { h->call(h->to, h->kind, h->device, h->attribute, a, b); return S_OK; }

// A handler for a WinRT event or for the end of a WinRT operation, which are both called with two arguments. The caller
// releases it.
void *ble_win_handler(const GUID *id, uint64_t to, uint64_t kind, uint64_t device, uint64_t attribute, Callback call) {
  static void *methods[] = {ask, add, drop, invoke};
  Handler *h = malloc(sizeof *h);
  if (h) *h = (Handler){methods, 1, *id, to, kind, device, attribute, call};
  return h;
}

// Records on their way from the callbacks' threads to the program's. While `wake` is set, one byte lies in that socket
// for as long as there are records, for a program that polls.
typedef struct { SRWLOCK lock; CONDITION_VARIABLE filled; char *bytes; size_t from, to, room; SOCKET wake, woken; } Queue;

Queue *ble_win_queue(void) {
  Queue *q = calloc(1, sizeof *q);
  if (q) q->wake = q->woken = INVALID_SOCKET;
  return q;
}
void ble_win_put(Queue *q, const char *bytes, uint64_t n) {
  AcquireSRWLockExclusive(&q->lock);
  int empty = q->from == q->to;
  if (q->to + n > q->room) {
    // First use the space of what was taken; then twice the room.
    memmove(q->bytes, q->bytes + q->from, q->to -= q->from);
    q->from = 0;
    if ((q->to + n) * 2 > q->room) {
      char *more = realloc(q->bytes, (q->to + n) * 4);
      if (!more) abort(); // a lost record would leave the program waiting for ever
      q->bytes = more;
      q->room = (q->to + n) * 4;
    }
  }
  memcpy(q->bytes + q->to, bytes, n);
  q->to += n;
  if (empty && q->wake != INVALID_SOCKET) send(q->wake, "", 1, 0);
  ReleaseSRWLockExclusive(&q->lock);
  WakeConditionVariable(&q->filled);
}
// Waits up to `ms` for something and takes as much as fits.
uint64_t ble_win_take(Queue *q, char *out, uint64_t room, uint32_t ms) {
  AcquireSRWLockExclusive(&q->lock);
  while (q->from == q->to && ms && SleepConditionVariableSRW(&q->filled, &q->lock, ms, 0)) {}
  uint64_t n = min(room, q->to - q->from);
  char byte;
  if (n) memcpy(out, q->bytes + q->from, n);
  q->from += n;
  if (n && q->from == q->to) {
    q->from = q->to = 0;
    if (q->wake != INVALID_SOCKET) recv(q->woken, &byte, 1, 0);
  }
  ReleaseSRWLockExclusive(&q->lock);
  return n;
}
// From here on `woken` is readable while there are records.
void ble_win_wake(Queue *q, SOCKET wake, SOCKET woken) {
  AcquireSRWLockExclusive(&q->lock);
  if (q->wake == INVALID_SOCKET) {
    q->wake = wake;
    q->woken = woken;
    if (q->from != q->to) send(wake, "", 1, 0);
  }
  ReleaseSRWLockExclusive(&q->lock);
}
