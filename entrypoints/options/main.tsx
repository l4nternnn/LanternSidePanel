import { createRoot } from 'react-dom/client';
import { MotionRoot } from '../../src/components/ui';
import '../../src/style.css';
import Options from './App';

createRoot(document.getElementById('root')!).render(<MotionRoot><Options /></MotionRoot>);
