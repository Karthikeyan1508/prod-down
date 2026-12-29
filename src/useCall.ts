import { useEffect, useRef, useState } from 'react'
import { post, useSim, type Name } from './model'
import { TurnDetector, toWave } from './speech.mjs'

export function useCall(
  calling: boolean,
  busy: string,
  manual: boolean,
  send: (by: Name, text: string) => Promise<void>,
) {
  const { s, toast, paused, speaking, stop, configured } = useSim()
  const [mode, setMode] = useState<'off' | 'connecting' | 'listening' | 'talking' | 'processing'>('off')
  const [muted, mute] = useState(false)
  const cleanup = useRef<() => void>(() => {})
  const current = useRef({ s, speaking, busy, send, stop, paused, manual })
  current.current = { s, speaking, busy, send, stop, paused, manual }
  function disable() {
    cleanup.current()
    cleanup.current = () => {}
    setMode('off')
  }
  useEffect(() => {
    if (!calling || paused || s.page === 'Report') disable()
  }, [calling, paused, s.page])
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) disable()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', disable)
    return () => {
      cleanup.current()
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', disable)
    }
  }, [])
  async function toggle() {
    if (mode !== 'off') {
      disable()
      mute(true)
      return
    }
    if (!configured || !navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      toast('Hands-free needs a configured Sarvam server, localhost and microphone support.')
      return
    }
    mute(false)
    setMode('connecting')
    const ctrl = new AbortController()
    let stream: MediaStream | undefined,
      ctx: AudioContext | undefined,
      node: AudioWorkletNode | undefined
    const dispose = () => {
      ctrl.abort()
      stream?.getTracks().forEach((t) => t.stop())
      if (node) {
        node.port.onmessage = null
        node.disconnect()
      }
      if (ctx && ctx.state !== 'closed') void ctx.close()
    }
    cleanup.current = dispose
    try {
      ctx = new AudioContext()
      await ctx.resume()
      if (ctrl.signal.aborted) return
      await ctx.audioWorklet.addModule('/mic.js')
      if (ctrl.signal.aborted) return
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      })
      if (ctrl.signal.aborted) {
        dispose()
        return
      }
      stream.getTracks()[0].onended = () => {
        if (!ctrl.signal.aborted) {
          disable()
          toast('Microphone disconnected.')
        }
      }
      node = new AudioWorkletNode(ctx, 'proddown-input', { numberOfOutputs: 0 })
      const detector = new TurnDetector()
      let processing = false,
        errors = 0
      const rate = ctx.sampleRate
      node.port.onmessage = async (e: MessageEvent<Float32Array>) => {
        if (ctrl.signal.aborted || processing) return
        const latest = current.current
        if (document.hidden || latest.paused || latest.s.page === 'Report') {
          disable()
          return
        }
        if (latest.busy || latest.manual) {
          detector.reset()
          return
        }
        const event = detector.feed(e.data, !!latest.speaking)
        if (event === 'start') {
          if (latest.speaking) latest.stop()
          setMode('talking')
        } else if (Array.isArray(event)) {
          if (!event.length) {
            setMode('listening')
            return
          }
          processing = true
          setMode('processing')
          try {
            const form = new FormData()
            form.append('file', toWave(event, rate), 'turn.wav')
            form.set('lang', latest.s.lang)
            const result = await post('listen', form, ctrl.signal)
            if (ctrl.signal.aborted) return
            const text = String(result.text || '').trim()
            if (text) await current.current.send(latest.s.person, text)
            errors = 0
          } catch (e) {
            if (ctrl.signal.aborted) return
            if (++errors >= 2) {
              disable()
              toast('Listening stopped after two errors. Check the mic or use chat.')
            } else toast((e as Error).message)
          } finally {
            processing = false
            if (!ctrl.signal.aborted) setMode('listening')
          }
        }
      }
      ctx.createMediaStreamSource(stream).connect(node)
      setMode('listening')
    } catch {
      if (ctrl.signal.aborted) return
      disable()
      toast('Couldn’t open the microphone. Allow mic access or use text chat.')
    }
  }
  return {
    mode,
    muted,
    toggle,
    disable,
    active: mode !== 'off',
    occupied: mode === 'talking' || mode === 'processing',
  }
}
