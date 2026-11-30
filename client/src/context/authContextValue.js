import { createContext } from 'react';

// The context object itself lives in its own file (so AuthContext.jsx only exports a component)
export const AuthContext = createContext(null);
