
import { predictNextChord } from './predictNextChord.js';
import { SettingsMap } from './SettingsMap.js'

/**
 * The core of the app. Draws the interface, handles scheduling future beats, plays the metronome sound. Is there anything it can't do?
 * @abstract
 */
export class ChordChartPracticeApp {
  /**
   * Internal state for the app. User-configurable settings are handled by SettingsManager.
   * @protected
   */
  state = {
    /**
     * How many beats we are into the PHRASE, which is defined as 1 or more measures
     */
    beat: 0,

    /**
     * current and upcoming chord strings
     * @type {string[]}
     * */
    chords: ['CMaj7'],

    /**
     * Last 2 chords used
     */
    history: ['D-7', 'G7'],

    /**
     * @type {'playing' | 'paused'}
     */
    playState: 'playing',
  };

  /**
   * @type {NodeJS.Timeout | number | null}
   * @private
   * */ nextBeatTimeout1 = null;
  /**
   * @type {NodeJS.Timeout | number | null}
   * @private
   * */ nextBeatTimeout2 = null;

  /**
   * Manages the user-configurable settings for the app
   * @protected
   * @readonly
   */
  settings = new SettingsMap();

  constructor() {
    this.mainLoop();
  }

  /**
   * The main loop. Runs on each "beat" to redraw the interface and play the metronome sound.
   * @private
   */
  mainLoop() {
    this.state.beat += 1;
    if (this.state.beat === 1 || this.getPhraseProgress() > 1) this.nextPhrase();

    this.drawInterface();

    if (this.state.playState === 'playing') this.scheduleNextBeat();
  }

  scheduleNextBeat() {
    this.cancelNextBeat();
    // use setTimeout over setInterval so changing the tempo "just works"
    const nextBeat = this.state.beat + 1; // freeze the beat to sidestep timing issues
    this.nextBeatTimeout1 = setTimeout(() => this.doMetronome(nextBeat), this.getMSPerBeat() + this.settings.get('metronomeDelay'))
    this.nextBeatTimeout2 = setTimeout(this.mainLoop.bind(this), this.getMSPerBeat());
  }

  cancelNextBeat() {
    if (this.nextBeatTimeout1?.close) {
      this.nextBeatTimeout1?.close();
      this.nextBeatTimeout2?.close();
    } else if (typeof this.nextBeatTimeout1 === 'number') {
      clearTimeout(this.nextBeatTimeout1);
      clearTimeout(this.nextBeatTimeout2);
    }

    this.nextBeatTimeout1 = null;
    this.nextBeatTimeout2 = null;
  }

  togglePlayState() {
    if (this.state.playState === 'paused') {
      this.state.playState = 'playing';
      this.scheduleNextBeat();
    } else {
      this.state.playState = 'paused';
      this.cancelNextBeat();
    }
  }

  /**
   * Get the number of milliseconds in a beat.
   * `setTimeout` isn't actually that precise, but that's okay since we're only ever scheduling 1 event into the future.
   */
  getMSPerBeat() { return 60 * 1000 / this.settings.get('tempo'); }

  /**
   * Get the progress in the measure, as a number 0-1.
   */
  getMeasureProgress() {
    const p = (this.state.beat % this.settings.get('timeSignature')) / this.settings.get('timeSignature');
    return p === 0 ? 1 : p;
  }

  /**
   * Get the progress in the phrase (1 or more measures), as a number 0-1.
   */
  getPhraseProgress() { return this.state.beat / (this.settings.get('timeSignature') * this.getMeasuresPerPhrase()); }

  /**
   * Get the number of chords per measure
   * @returns {number}
   */
  getChordsPerMeasure() {
    if (this.settings.get('chordDuration') === 0) { // 1 beat
      return this.settings.get('timeSignature');
    } else if (this.settings.get('chordDuration') === 1) { // 2 beats
      return Math.floor(this.settings.get('timeSignature') / 2)
    } else if (this.settings.get('chordDuration') === 2) { // 1 measure
      return 1;
    } else { // 2 measures
      return 0.5;
    }
  }

  getMeasuresPerPhrase() {
    return this.settings.get('chordDuration') === 3 ? 2 : 1;
  }

  getChordsPerPhrase() {
    return this.getChordsPerMeasure() * this.getMeasuresPerPhrase();
  }

  /**
   * Divide state.chords into measure arrays, where each one is an array of one or more chord strings (can be `%` for "repeat the last chord")
   */
  getMeasures() {
    /** @type {string[][]} */ const measures = [];

    const chordsPerMeasure = this.getChordsPerMeasure();
    /** @type {string[]} */ let measure = [];
    for (const chord of this.state.chords) {
      measure.push(chord);
      if (measure.length >= chordsPerMeasure) {
        measures.push(measure);
        measure = [];
      }

      if (chordsPerMeasure < 1) {
        for(let i = chordsPerMeasure; i < 1; i += chordsPerMeasure) {
          measures.push(['%']);
        }
      }
    }
    return measures;
  }
  
  /**
   * Stuff that happens at the beginning of each phrase (choosing the next chords and setting beat to 0)
   * @private
   */
  nextPhrase() {
    this.state.beat = 1;
    this.state.history = [this.state.history[1], this.state.chords[0]];
    const deletedChords = this.state.chords.splice(0, this.getChordsPerPhrase()); // pop-front the previous phrase
    let prev2 = [...this.state.history, ...deletedChords, ...this.state.chords].slice(-2);
    while(this.state.chords.length < this.getChordsPerPhrase() * (this.settings.get('lookahead') + 1)) {
      const nextChord = predictNextChord({
        chord1String: prev2[0],
        chord2String: prev2[1],
        prediction: this.settings.get('prediction'),
        complexity: this.settings.get('complexity'),
        bassNotes: this.settings.get('bassNotes'),
        accidentals: this.settings.get('accidentals')
      });
      this.state.chords.push(nextChord);
      prev2 = [prev2[1], nextChord];
    }
  }

  /**
   * Plays the metronome sound. Called from the "main loop" on each beat.
   */
  doMetronome(beat) {
    beat = beat % this.settings.get('timeSignature');
    if (this.settings.get('metronome') !== 0) {
      if (beat === 1) {
        this.player.play('resources/high2.mp3');
      } else if (this.settings.get('metronome') === 2 && beat % 2 === 1) {
        this.player.play('resources/low2.mp3');
      } else if (this.settings.get('metronome') === 3) {
        this.player.play('resources/low2.mp3');
      }
    }
  }

  /**
   * Play a metronome tick sound
   * @abstract
   */
  playMetronomeTick() {
    throw new Error('playMetronomeTick must be overridden')
  }

  /**
   * Draw the interface. Runs in the "main loop" on each beat, or on keyboard input
   * @abstract
   */
  drawInterface() {
    throw new Error('drawInterface must be overridden')
  }
}