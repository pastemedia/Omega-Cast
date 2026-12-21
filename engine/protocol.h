#pragma once
#include <cstdint>
#include <cstddef>

namespace Cast {
constexpr std::uint32_t maxEdge = 4096;
constexpr std::size_t capacity = 64 + 4ULL*maxEdge*maxEdge;
enum Mode : std::uint32_t { Picture, Black, Bars, Grid, Hold };
struct Header {
    volatile std::int32_t pending;
    std::uint32_t width, height;
    volatile std::uint32_t mode, heartbeat;
    volatile std::int32_t stop, presented;
    volatile std::uint32_t gain, gamma;
    volatile std::int32_t emergency;
    // Producer writes frameId before publishing pending. Renderer publishes
    // a consistent sample between odd/even changes to timingSequence.
    volatile std::uint32_t frameId, completedId, completedMs;
    volatile std::uint32_t presents, intervalMs, timingSequence;
};
static_assert(sizeof(Header)==64 && offsetof(Header,stop)==20 && offsetof(Header,frameId)==40 && offsetof(Header,timingSequence)==60);
constexpr bool valid(std::uint32_t width, std::uint32_t height) {
    return width>=64 && width<=maxEdge && height>=64 && height<=maxEdge;
}
constexpr std::uint64_t watchdogMs = 1200;
constexpr bool expired(std::uint64_t age) { return age >= watchdogMs; }
constexpr Mode output(std::uint32_t request, std::uint64_t staleMs, bool emergency) {
    return emergency || expired(staleMs) || request>Hold ? Black : static_cast<Mode>(request);
}
}
