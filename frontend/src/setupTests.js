// Runs before each test file. Adds what the simulated browser (jsdom) lacks.
import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'util';

// Tests never reach a real server
process.env.REACT_APP_SUPABASE_URL = 'http://supabase.test';
process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY = 'test';
process.env.REACT_APP_API_URL = 'http://api.test';

Object.assign(global, { TextEncoder, TextDecoder }); // For react-router

window.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
Element.prototype.scrollIntoView = () => {};

// jsdom can't read some of Ant Design's newer style rules, or the styles of scrollbars
const { getComputedStyle } = window;
window.getComputedStyle = (element) => {
    try {
        return getComputedStyle(element);
    } catch {
        return element.style;
    }
};
