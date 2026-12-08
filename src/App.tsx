import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout/Layout';
import { Home } from './components/Home/Home';
import { CharCounter } from './components/CharCounter/CharCounter';
import { DifferenceOfCharacterSet } from './components/DifferenceOfCharacterSet/DifferenceOfCharacterSet';
import { ShiritoriSolver } from './components/ShiritoriSolver/ShiritoriSolver';
import { WordVenn } from './components/WordVenn/WordVenn';
import { WordLatticeSolver } from './components/WordLatticeSolver/WordLatticeSolver';
import { SkeletonSolver } from './components/SkeletonSolver/SkeletonSolver';
import KanaVisualizer from './components/KanaVisualizer/KanaVisualizer';
import { PrefectureRegex } from './components/PrefectureRegex/PrefectureRegex';
import { CharShifter } from './components/CharShifter/CharShifter';
import { CubeVisualizer } from './components/CubeVisualizer/CubeVisualizer';
import { PalindromeChecker } from './components/PalindromeChecker/PalindromeChecker';
import { PalindromeArranger } from './components/PalindromeArranger/PalindromeArranger';
import { SequenceSkipper } from './components/SequenceSkipper/SequenceSkipper';
import { NumberToChar } from './components/NumberToChar/NumberToChar';
import { AmidaSolver } from './components/AmidaSolver/AmidaSolver';
import { LineWrapper } from './components/LineWrapper/LineWrapper';
import { CharPicker } from './components/CharPicker/CharPicker';
import { TanukiSolver } from './components/TanukiSolver/TanukiSolver';
import { MazeHelper } from './components/MazeHelper/MazeHelper';
import { TilingSolver } from './components/TilingSolver/TilingSolver';
import { FamousSequences } from './components/FamousSequences/FamousSequences';
import { NationalHolidays } from './components/NationalHolidays/NationalHolidays';
import { CryptarithmSolver } from './components/CryptarithmSolver/CryptarithmSolver';
import { StrokeCount } from './components/StrokeCount/StrokeCount';
import { LineSorter } from './components/LineSorter/LineSorter';
import { PrefectureSet } from './components/PrefectureSet/PrefectureSet';

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/char-counter" element={<CharCounter />} />
          <Route path="/difference-of-character-set" element={<DifferenceOfCharacterSet />} />
          <Route path="/shiritori-solver" element={<ShiritoriSolver />} />
          <Route path="/word-venn" element={<WordVenn />} />
          <Route path="/word-lattice-solver" element={<WordLatticeSolver />} />
          <Route path="/skeleton-solver" element={<SkeletonSolver />} />
          <Route path="/kana-visualizer" element={<KanaVisualizer />} />
          <Route path="/prefecture-regex" element={<PrefectureRegex />} />
          <Route path="/char-shifter" element={<CharShifter />} />
          <Route path="/cube-visualizer" element={<CubeVisualizer />} />
          <Route path="/palindrome-checker" element={<PalindromeChecker />} />
          <Route path="/palindrome-arranger" element={<PalindromeArranger />} />
          <Route path="/sequence-skipper" element={<SequenceSkipper />} />
          <Route path="/number-to-char" element={<NumberToChar />} />
          <Route path="/amida-solver" element={<AmidaSolver />} />
          <Route path="/line-wrapper" element={<LineWrapper />} />
          <Route path="/char-picker" element={<CharPicker />} />
          <Route path="/tanuki-solver" element={<TanukiSolver />} />
          <Route path="/maze-helper" element={<MazeHelper />} />
          <Route path="/tiling-solver" element={<TilingSolver />} />
          <Route path="/famous-sequences" element={<FamousSequences />} />
          <Route path="/national-holidays" element={<NationalHolidays />} />
          <Route path="/cryptarithm-solver" element={<CryptarithmSolver />} />
          <Route path="/stroke-count" element={<StrokeCount />} />
          <Route path="/line-sorter" element={<LineSorter />} />
          <Route path="/prefecture-set" element={<PrefectureSet />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
