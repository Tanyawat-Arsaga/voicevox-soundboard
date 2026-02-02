import React, { useState, useRef } from 'react'
import axios from 'axios'
import './VoicevoxTTS.css'

interface Speaker {
  name: string
  speaker_uuid: string
  styles: {
    name: string
    id: number
  }[]
}

interface SavedPhrase {
  id: string
  text: string
  speakerId: number
  speakerName: string
}

const VoicevoxTTS: React.FC = () => {
  const [text, setText] = useState('')
  const [speakerId, setSpeakerId] = useState(() => {
    const saved = localStorage.getItem('voicevox-speakerId')
    return saved ? Number(saved) : 1
  })
  const [speakers, setSpeakers] = useState<Speaker[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isPlaying, setIsPlaying] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
    return localStorage.getItem('voicevox-deviceId') || 'default'
  })
  const [savedPhrases, setSavedPhrases] = useState<SavedPhrase[]>(() => {
    const stored = localStorage.getItem('voicevox-soundboard')
    if (stored) {
      try {
        return JSON.parse(stored)
      } catch (e) {
        return []
      }
    }
    return []
  })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [editSpeakerId, setEditSpeakerId] = useState(1)
  const audioRef = useRef<HTMLAudioElement>(null)

  React.useEffect(() => {
    fetchSpeakers()
    loadAudioDevices()

    // Listen for device changes
    navigator.mediaDevices.addEventListener('devicechange', loadAudioDevices)
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', loadAudioDevices)
    }
  }, [])

  // Save preferences when they change
  React.useEffect(() => {
    localStorage.setItem('voicevox-speakerId', speakerId.toString())
  }, [speakerId])

  React.useEffect(() => {
    localStorage.setItem('voicevox-deviceId', selectedDeviceId)
  }, [selectedDeviceId])

  // Update audio device when selection changes
  React.useEffect(() => {
    if (audioRef.current && 'setSinkId' in audioRef.current) {
      (audioRef.current as any).setSinkId(selectedDeviceId)
        .then(() => console.log('Device updated to:', selectedDeviceId))
        .catch((err: any) => console.error('Failed to update device:', err))
    }
  }, [selectedDeviceId])

  const fetchSpeakers = async () => {
    try {
      const response = await axios.get('/api/speakers')
      setSpeakers(response.data)
    } catch (err) {
      console.error('Failed to fetch speakers:', err)
      setError('Failed to connect to VOICEVOX engine. Please make sure it is running on port 50021.')
    }
  }

  const loadAudioDevices = async () => {
    try {
      let devices = await navigator.mediaDevices.enumerateDevices()
      let audioOutputs = devices.filter(device => device.kind === 'audiooutput')

      if (audioOutputs.length === 0 || audioOutputs[0].label === '') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          stream.getTracks().forEach(track => track.stop())
          devices = await navigator.mediaDevices.enumerateDevices()
          audioOutputs = devices.filter(device => device.kind === 'audiooutput')
        } catch (permErr) {
          console.log('Permission denied for audio devices, using default')
        }
      }

      setAudioDevices(audioOutputs)
    } catch (err) {
      console.error('Failed to load audio devices:', err)
      setAudioDevices([])
    }
  }

  const synthesizeSpeech = async (textToSpeak: string, speakerToUse: number) => {
    const audioQueryResponse = await axios.post(
      `/api/audio_query?text=${encodeURIComponent(textToSpeak)}&speaker=${speakerToUse}`
    )

    const synthesisResponse = await axios.post(
      `/api/synthesis?speaker=${speakerToUse}`,
      audioQueryResponse.data,
      {
        responseType: 'blob',
        headers: {
          'Content-Type': 'application/json',
          'accept': 'audio/wav'
        }
      }
    )

    const audioUrl = URL.createObjectURL(synthesisResponse.data)
    if (audioRef.current) {
      audioRef.current.src = audioUrl

      if ('setSinkId' in audioRef.current) {
        try {
          await (audioRef.current as any).setSinkId(selectedDeviceId)
        } catch (err) {
          console.error('Failed to set audio output device:', err)
        }
      }

      audioRef.current.play()
    }
  }

  const generateSpeech = async () => {
    if (!text.trim()) {
      setError('Please enter some text')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      await synthesizeSpeech(text, speakerId)
    } catch (err) {
      console.error('Error generating speech:', err)
      setError('Failed to generate speech. Please check if VOICEVOX engine is running.')
    } finally {
      setIsLoading(false)
    }
  }

  const savePhrase = () => {
    if (!text.trim()) return

    const speaker = speakers
      .flatMap(s => s.styles.map(style => ({ ...style, speakerName: `${s.name} - ${style.name}` })))
      .find(s => s.id === speakerId)

    const newPhrase: SavedPhrase = {
      id: Date.now().toString(),
      text: text,
      speakerId: speakerId,
      speakerName: speaker?.speakerName || 'Unknown'
    }

    const updated = [...savedPhrases, newPhrase]
    setSavedPhrases(updated)
    localStorage.setItem('voicevox-soundboard', JSON.stringify(updated))
    setText('')
  }

  const playPhrase = async (phrase: SavedPhrase) => {
    setIsPlaying(phrase.id)
    setError(null)

    try {
      await synthesizeSpeech(phrase.text, phrase.speakerId)
      audioRef.current!.onended = () => setIsPlaying(null)
    } catch (err) {
      console.error('Error playing phrase:', err)
      setIsPlaying(null)
      setError('Failed to play phrase')
    }
  }

  const deletePhrase = (id: string) => {
    const updated = savedPhrases.filter(p => p.id !== id)
    setSavedPhrases(updated)
    localStorage.setItem('voicevox-soundboard', JSON.stringify(updated))
  }

  const startEdit = (phrase: SavedPhrase) => {
    setEditingId(phrase.id)
    setEditText(phrase.text)
    setEditSpeakerId(phrase.speakerId)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditText('')
    setEditSpeakerId(1)
  }

  const saveEdit = () => {
    if (!editingId || !editText.trim()) return

    const speaker = speakers
      .flatMap(s => s.styles.map(style => ({ ...style, speakerName: `${s.name} - ${style.name}` })))
      .find(s => s.id === editSpeakerId)

    const updated = savedPhrases.map(p =>
      p.id === editingId
        ? { ...p, text: editText, speakerId: editSpeakerId, speakerName: speaker?.speakerName || p.speakerName }
        : p
    )

    setSavedPhrases(updated)
    localStorage.setItem('voicevox-soundboard', JSON.stringify(updated))
    cancelEdit()
  }

  return (
    <div className="voicevox-tts">
      <h1>VOICEVOX Text-to-Speech</h1>

      <div className="app-layout">
        <div className="left-panel">
          <div className="main-controls">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter text to convert to speech..."
              rows={6}
              disabled={isLoading}
            />

            <div className="settings-row">
              <div className="select-group">
                <label htmlFor="speaker">Speaker:</label>
                <select
                  id="speaker"
                  value={speakerId}
                  onChange={(e) => setSpeakerId(Number(e.target.value))}
                  disabled={isLoading}
                >
                  {speakers.map((speaker) =>
                    speaker.styles.map((style) => (
                      <option key={style.id} value={style.id}>
                        {speaker.name} - {style.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="select-group">
                <label htmlFor="device">Device:</label>
                <select
                  id="device"
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  disabled={isLoading}
                >
                  <option value="default">Default</option>
                  {audioDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Device ${device.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="button-row">
              <button
                onClick={generateSpeech}
                disabled={isLoading || !text.trim()}
                className="primary-btn"
              >
                {isLoading ? 'Generating...' : 'Generate Speech'}
              </button>
              <button
                onClick={savePhrase}
                disabled={!text.trim()}
                className="secondary-btn"
              >
                Add to Soundboard
              </button>
            </div>

            {error && <div className="error">{error}</div>}

            <audio ref={audioRef} controls />
          </div>
        </div>

        <div className="right-panel">
          <div className="soundboard">
            <h2>Soundboard</h2>
            <div className="phrase-grid">
              {savedPhrases.length === 0 ? (
                <div className="empty-state">
                  No saved phrases yet. Add some phrases to get started!
                </div>
              ) : (
                savedPhrases.map((phrase) => (
                  <div key={phrase.id} className="phrase-card">
                    {editingId === phrase.id ? (
                      <div className="edit-form">
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={2}
                          autoFocus
                        />
                        <select
                          value={editSpeakerId}
                          onChange={(e) => setEditSpeakerId(Number(e.target.value))}
                        >
                          {speakers.map((speaker) =>
                            speaker.styles.map((style) => (
                              <option key={style.id} value={style.id}>
                                {speaker.name} - {style.name}
                              </option>
                            ))
                          )}
                        </select>
                        <div className="edit-buttons">
                          <button onClick={saveEdit} className="save-btn">Save</button>
                          <button onClick={cancelEdit} className="cancel-btn">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          className={`phrase-btn ${isPlaying === phrase.id ? 'playing' : ''}`}
                          onClick={() => playPhrase(phrase)}
                          disabled={isPlaying === phrase.id}
                        >
                          <div className="phrase-text">{phrase.text}</div>
                          <div className="phrase-speaker">{phrase.speakerName}</div>
                        </button>
                        <button
                          className="edit-btn"
                          onClick={() => startEdit(phrase)}
                          title="Edit"
                        >
                          ✏️
                        </button>
                        <button
                          className="delete-btn"
                          onClick={() => deletePhrase(phrase.id)}
                          title="Delete"
                        >
                          ×
                        </button>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default VoicevoxTTS