// Theme state and the shared colour tokens every page uses (F24).
import { createContext, useCallback, useContext, useMemo, useState } from "react";

const ThemeContext = createContext(null);

function readSaved() {
  try {
    const saved = localStorage.getItem("darkMode");
    return saved ? JSON.parse(saved) : true;
  } catch {
    return true;
  }
}

function tokens(dark) {
  return {
    page: dark ? "bg-gray-950 text-white" : "bg-white text-gray-900",
    card: dark ? "bg-gray-900 border-gray-700" : "bg-gray-50 border-gray-200",
    heading: dark ? "text-yellow-400" : "text-blue-700",
    muted: dark ? "text-gray-400" : "text-gray-600",
    divider: dark ? "border-gray-700" : "border-gray-200",
    tableHead: dark ? "bg-gray-800 text-yellow-400" : "bg-blue-100 text-blue-900",
    row: dark ? "border-t border-gray-800" : "border-t border-gray-200",
    rowHover: dark ? "hover:bg-gray-800" : "hover:bg-gray-100",
    input: `w-full px-3 py-2 rounded-lg text-sm border focus:outline-none focus:ring-2 ${
      dark
        ? "bg-gray-800 text-gray-100 border-gray-600 placeholder-gray-500 focus:ring-yellow-400"
        : "bg-white text-gray-900 border-gray-300 placeholder-gray-400 focus:ring-blue-500"
    }`,
    accent: dark ? "text-yellow-400" : "text-blue-600",
  };
}

export function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(readSaved);

  // Persist only when the user changes it, not on first render (F34)
  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("darkMode", JSON.stringify(next));
      } catch {
        // storage blocked: the theme just won't persist
      }
      return next;
    });
  }, []);

  const value = useMemo(() => ({ darkMode, toggleDarkMode, t: tokens(darkMode) }), [darkMode, toggleDarkMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext);
}
