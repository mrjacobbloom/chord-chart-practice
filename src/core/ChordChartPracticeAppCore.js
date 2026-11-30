
import { ChordGenerator } from './ChordGenerator.js';
import { SettingsMap } from './SettingsMap.js'

/**
 * The model of the app. Handles choosing chords and scheduling beats
 * @abstract
 */
export class ChordChartPracticeAppCore {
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
     * @type {PlayState}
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

  // @ts-expect-error
  /** @type {ChordGenerator} */ chordGenerator

  /**
   * Must be called by subclass to inject dependencies and start the app.
   * @param {Tonal} Tonal
   * @param {Cadence[]} CADENCE_DATA
   */
  init(Tonal, CADENCE_DATA) {
    this.chordGenerator = new ChordGenerator(Tonal, CADENCE_DATA, this.settings);
    this.mainLoop();
  }

  /**
   * The main loop. Runs on each "beat" to redraw the interface and play the metronome sound.
   * @private
   */
  mainLoop() {
    this.state.beat += 1;
    if (this.state.beat === 1 || this.getPhraseProgress() > 1) this.nextPhrase();

    this.onBeat();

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
    if (typeof this.nextBeatTimeout1 === 'number') {
      clearTimeout(this.nextBeatTimeout1);
      clearTimeout(/** @type {number} */ (this.nextBeatTimeout2));
    } else if (this.nextBeatTimeout1?.close) {
      this.nextBeatTimeout1.close();
      (/** @type {NodeJS.Timeout} */ (this.nextBeatTimeout2)).close();
    }

    this.nextBeatTimeout1 = null;
    this.nextBeatTimeout2 = null;
  }

  /**
   * Toggle the play state or swt it to a specific value
   * @param {PlayState} newPlayState 
   * @returns {PlayState} The new play state
   */
  togglePlayState(newPlayState = this.state.playState === 'paused' ? 'playing' : 'paused') {
    this.state.playState = newPlayState;
    if (newPlayState === 'playing') {
      this.scheduleNextBeat();
    } else {
      this.cancelNextBeat();
    }

    return this.state.playState;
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
   * Divide state.chords into the measure arrays that should be displayed, where each one is an array of one or more chord strings (can be `%` for "repeat the last chord")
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

    if (measure.length) measures.push(measure);

    const measuresIntoPhrase = Math.floor((this.state.beat - 1) / this.settings.get('timeSignature'));
    if (measuresIntoPhrase > 0) measures.splice(0, measuresIntoPhrase);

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
    const targetChordsLength = this.getChordsPerPhrase() * (this.settings.get('lookahead') + 1);
    while(this.state.chords.length < targetChordsLength) {
      const nextChord = this.chordGenerator.predictNextChord(prev2[0], prev2[1]);
      this.state.chords.push(nextChord);
      prev2 = [prev2[1], nextChord];
    }
    while(this.state.chords.length > targetChordsLength) {
      this.state.chords.pop();
    }
  }

  /**
   * Plays the metronome sound. Called from the "main loop" on each beat.
   * @param {number} beat
   */
  doMetronome(beat) {
    beat = beat % this.settings.get('timeSignature');
    if (this.settings.get('metronome') !== 0) {
      if (beat === 1) {
        this.playMetronomeSound(true);
      } else if (this.settings.get('metronome') === 2 && beat % 2 === 1) {
        this.playMetronomeSound(false);
      } else if (this.settings.get('metronome') === 3) {
        this.playMetronomeSound(false);
      }
    }
  }

  /**
   * Play a metronome tick sound.
   * @param {boolean} isFirstBeat
   * @abstract
   */
  playMetronomeSound(isFirstBeat) {
    throw new Error('playMetronomeTick must be overridden')
  }

  /**
   * Hook for subclasses to run code on each beat
   * @abstract
   */
  onBeat() { }
}