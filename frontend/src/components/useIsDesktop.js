import { useEffect, useState } from 'react';

const query = window.matchMedia('(min-width: 992px)'); // Same breakpoint as index.css

const useIsDesktop = () => {
    const [matches, setMatches] = useState(query.matches);
    useEffect(() => {
        const update = () => setMatches(query.matches);
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);
    return matches;
};

export default useIsDesktop;
