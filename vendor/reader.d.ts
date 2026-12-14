export {}
declare global {
  interface Window {
    MediaMTXWebRTCReader: new(config: {
      url: string
      onError: (error: string) => void
      onTrack: (event: RTCTrackEvent) => void
    }) => {close(): void}
  }
}
