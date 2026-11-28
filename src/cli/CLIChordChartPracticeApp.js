import { ChordChartPracticeApp } from '../core/ChordChartPracticeApp.js';
import { COLORS } from './colors.js';
import { Player } from './Player.js';
import { SettingsViewer } from './SettingsViewer.js';

const MEASURE_CHAR_LENGTH = 10;

/**
 * The core of the app. Draws the interface, handles scheduling future beats, plays the metronome sound. Is there anything it can't do?
 */
export class CLIChordChartPracticeApp extends ChordChartPracticeApp {

  settingsOpen = false;
  /** @type {SettingsViewer} */ settingsViewer = null;

  /**
   * Plays a given sound.
   * @private
   * @readonly
   */
  player = new Player();

  constructor() {
    super();

    this.settingsViewer = new SettingsViewer(this.settings);
    this.setupKeyboardInput();
  }

  /**
   * Setup keyboard input.
   * Adapted from https://stackoverflow.com/a/30687420
   * @private
   */
  setupKeyboardInput() {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', this.handleKeyboardInput.bind(this));
  }

  /**
   * Handle key presses and stuff.
   * Adapted from https://stackoverflow.com/a/30687420
   * @param {Buffer} key
   * @private
   */
  handleKeyboardInput(key) {
    const keyString = key.toString();
    if (this.settingsOpen && this.settingsViewer.handleKeyboardInput(keyString)) {
      // noop, input was handled by settingsManager
    } else if (keyString === 's') {
      this.settingsOpen = !this.settingsOpen;
      this.settings.selectedRow = 0;
    } else if (keyString === ' ') {
      this.togglePlayState();
    } else {
      process.exit();
    }

    // Redraw the interface immediately so the user believes the feedback is real
    this.drawInterface();
  }

  /**
   * Pad the given measure (chords array) as a string (centered in 10 spaces)
   * @param {string[]} measure
   * @private
   */
  padMeasure(measure) {
    const chordsStr = measure.join(' ');
    const length = Math.max(1, MEASURE_CHAR_LENGTH - chordsStr.length - 1)
    return ` ${chordsStr}${' '.repeat(length)}`;
  }

  /**
   * Use ANSI color codes to highlight the given string into a progress bar!
   * @param {string} string
   * @param {number} progress Progress in the measure, as a number 0-1
   * @private
   */
  progressBarIfyString(string, progress) {
    const progressLength = Math.round(progress * string.length);
    const progressPart = string.substring(0, progressLength);
    const remainderPart = string.substring(progressLength);
    return `${COLORS.gray(progressPart)}${remainderPart}`;
  }
  
  /**
   * Generate the "chord line" of the CLI
   * @private
   */
  genChordLine() {
    const measures = this.getMeasures();
    if (this.state.beat > this.settings.get('timeSignature')) measures.splice(0, 1);
    const [currentMeasure, ...futureMeasures] = measures;
    const currentMeasureProgressBar = this.progressBarIfyString(this.padMeasure(currentMeasure), this.getMeasureProgress());
    const futureMeasuresRendered = futureMeasures.map(m => this.padMeasure(m)).join('|');
    return `|${currentMeasureProgressBar}|${COLORS.dim(futureMeasuresRendered)} `; // Space on the end because cursor is ugly
  }

  playMetronomeTick(isFirstBeat) {
    this.player.play(isFirstBeat ? 'resources/high2.mp3' : 'resources/low2.mp3');
  }

  /**
   * Draw the interface. Runs in the "main loop" on each beat, or on keyboard input
   * @private
   */
  drawInterface() {
    console.clear();
    if (this.settingsOpen) {
      this.settingsViewer.drawInterface();
    } else {
      console.log(COLORS.dim('Play/Pause: [space]'));
      console.log(COLORS.dim('Open Settings: [s]'));
      console.log(COLORS.dim('Press any other key to exit.'));
      console.log('');
    }
    process.stdout.write(this.genChordLine()); // use stdout.write just to keep cursor on this line.
  }
}