import { ChordChartPracticeAppCore } from '../core/ChordChartPracticeAppCore.js';

/**
 * The web version of the chord chart practice tool. Implements the web renderer and metronome sound player.
 */
class WebChordChartPracticeApp extends ChordChartPracticeAppCore {

  CHORD_PARTS = /([A-G][b#x]*)([^/]*)(?:\/(.+))?/;

  $chordsArea = /** @type {HTMLDivElement} */ (document.querySelector('#chordsArea'));
  $settingsArea = /** @type {HTMLDivElement} */ (document.querySelector('#settingsArea'));
  /** @type {HTMLDivElement} */ $currentMeasure = /** @type {any} */ (null);
  /** @type {HTMLDivElement[]} */ $futureMeasures = [];

  $metronomeLow = /** @type {HTMLAudioElement} */ (document.querySelector('#metronomeLow'));
  $metronomeHigh = /** @type {HTMLAudioElement} */ (document.querySelector('#metronomeHigh'));

  constructor() {
    super();

    this.buildSettingsArea();
    this.buildChordsArea();

    fetch('../../resources/cadenceData.json')
      .then(response => response.json())
      .then(CADENCE_DATA => {
        this.init((/** @type {any} */ (window)).Tonal, CADENCE_DATA);
      });
  }

  buildChordsArea() {
    this.$chordsArea.innerHTML = '';
  
    this.$currentMeasure = document.createElement('div');
    this.$currentMeasure.classList.add('measure', 'current');
    this.$chordsArea.append(this.$currentMeasure);
  }

  buildSettingsArea() {
    this.$settingsArea.innerHTML = '';
    this.settings.map(setting => {
      const $container = document.createElement('div');
      const $title = document.createElement('strong');
      $title.textContent = `${setting.displayName}:`

      const $value = document.createElement('span');
      $value.textContent = this.settings.getDisplayValue(setting.name);

      const $decrButton = document.createElement('button');
      $decrButton.type = 'button';
      $decrButton.textContent = '-'
      $decrButton.addEventListener('click', () => {
        this.settings.decrement(setting.name);
        $value.textContent = this.settings.getDisplayValue(setting.name);
      });

      const $incrButton = document.createElement('button');
      $incrButton.type = 'button';
      $incrButton.textContent = '+'
      $incrButton.addEventListener('click', () => {
        this.settings.increment(setting.name);
        $value.textContent = this.settings.getDisplayValue(setting.name);
      });

      $container.append(
        $title,
        ' ',
        $value,
        ' ',
        $decrButton,
        ' ',
        $incrButton
      );
      this.$settingsArea.append($container);
    });
  }

  /**
   * Get $futureMeasures to the right length by creating or destroying measure divs
   * @param {number} length 
   */
  buildFutureMeasures(length) {
    while(this.$futureMeasures.length > length) {
      this.$futureMeasures.pop()?.remove();
    }
    while(length > this.$futureMeasures.length) {
      const measure = document.createElement('div');
      measure.classList.add('measure');
      this.$chordsArea.append(measure);
      this.$futureMeasures.push(measure)
    }
  }

  /**
   * Replace #, b, ##, bb with the corresponding unicode symbols. Bypassed for the sec because their spacing is bad
   * @param {string} str 
   */
  useUnicodeAccidentals(str) {
    return str;
      // .replaceAll('bb', '𝄫')
      // .replaceAll('##', '𝄪')
      // .replaceAll('b', '♭')
      // .replaceAll('#', '♯');
  }

  /**
   * Populate a measure element with chords
   * @param {HTMLDivElement} $measure 
   * @param {string[]} chordStrs 
   */
  setMeasureContent($measure, chordStrs) {
    $measure.textContent = '';
    for (const chordStr of chordStrs) {
      let tonic = '';
      let symbol = '';
      let bass = '';
      if (chordStr === '%') {
        tonic = '%';
      } else {
        ([, tonic = '', symbol = '', bass = ''] = chordStr.match(this.CHORD_PARTS) || []);
      }

      tonic = this.useUnicodeAccidentals(tonic);
      symbol = this.useUnicodeAccidentals(symbol);
      bass = this.useUnicodeAccidentals(bass);

      if (!tonic) {
        tonic = String(chordStr); // failsafe: show whatever non-parseable thing we were passed as the chord
        console.warn(`Could not parse chord: ${chordStr}`);
      }

      const $chord = document.createElement('div');
      $chord.classList.add('chord');
      $measure.append($chord);

      const $tonic = document.createElement('div');
      $tonic.classList.add('chord-tonic');
      $tonic.textContent = tonic;
      $chord.append($tonic);

      if (symbol) {
        const $symbol = document.createElement('div');
        $symbol.classList.add('chord-symbol');
        $symbol.textContent = symbol;
        $chord.append($symbol);
      }

      if (bass) {
        const $bass = document.createElement('div');
        $bass.classList.add('chord-bass');
        $bass.textContent = `/${bass}`; // @todo make slash pretty
        $chord.append($bass);
      }
    }
  }

  /**
   * @param {boolean} isFirstBeat
   */
  playMetronomeSound(isFirstBeat) {
    if (isFirstBeat) {
      this.$metronomeHigh.currentTime = 0;
      this.$metronomeHigh.play();
    } else {
      this.$metronomeLow.currentTime = 0;
      this.$metronomeLow.play();
    }
  }

  onBeat() {
    const [currentMeasure, ...futureMeasures] = this.getMeasures();

    // get $futureMeasures to the right length
    this.buildFutureMeasures(futureMeasures.length)
    

    this.setMeasureContent(this.$currentMeasure, currentMeasure);
    for (let i = 0; i < futureMeasures.length; i++) {
      this.setMeasureContent(this.$futureMeasures[i], futureMeasures[i]);
    }

    this.$currentMeasure.style.setProperty('--measure-progress', `${this.getMeasureProgress() * 100}%`)
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new WebChordChartPracticeApp();
});
