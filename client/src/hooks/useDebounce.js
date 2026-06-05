import { useEffect, useState } from 'react';

// This hook delays updating a value until a specified time has passed
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        // Set a timer to update the value
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        // Cleanup: If the user types again (value changes) BEFORE the timer ends,
        // clear the old timer. This restarts the clock.
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}

export default useDebounce;