import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { ConfigProvider } from 'antd';
import { antdLocales, useLocale } from '../i18n';
import { RefractionDefs } from './RefractionDefs';
import {
  effectiveReducedTransparency,
  readDensity,
  readOsReducedTransparency,
  readPreference,
  readReducedMotion,
  readRefractionPreference,
  readStoredReducedTransparency,
  supportsBackdropBlur,
  supportsRefraction,
} from './appearance';
import {
  buildTheme,
  dwpCssVars,
  resolvedMode,
  skinOf,
  surfaceOf,
  type Density,
  type Mode,
  type ThemePreference,
} from './theme';

type ThemeContextValue = {
  preference: ThemePreference;
  mode: Mode;
  density: Density;
  reducedMotion: boolean;
  /** Effective: the user's choice, else the OS, and always on without `backdrop-filter`. */
  reducedTransparency: boolean;
  /** False when the browser cannot blur the backdrop (the switch is then locked on). */
  backdropSupported: boolean;
  /** SVG refraction on glass edges: wanted, supported (Chromium) and not blocked by the above. */
  refraction: boolean;
  refractionSupported: boolean;
  setPreference: (preference: ThemePreference) => void;
  setDensity: (density: Density) => void;
  setReducedMotion: (reducedMotion: boolean) => void;
  setReducedTransparency: (reducedTransparency: boolean) => void;
  setRefraction: (refraction: boolean) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreference] = useState<ThemePreference>(readPreference);
  const [density, setDensity] = useState<Density>(readDensity);
  const [reducedMotion, setReducedMotion] = useState(readReducedMotion);
  const [transparencyChoice, setTransparencyChoice] = useState(readStoredReducedTransparency);
  const [osReducedTransparency, setOsReducedTransparency] = useState(readOsReducedTransparency);
  const [refractionWanted, setRefractionWanted] = useState(readRefractionPreference);
  const backdropSupported = useMemo(supportsBackdropBlur, []);
  const refractionSupported = useMemo(supportsRefraction, []);
  const [systemDark, setSystemDark] = useState(
    () =>
      typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const mode = resolvedMode(preference, systemDark);
  const locale = useLocale();
  const reducedTransparency = effectiveReducedTransparency(
    transparencyChoice,
    osReducedTransparency,
    backdropSupported,
  );
  const refraction =
    skinOf(mode) === 'glass' && refractionWanted && refractionSupported && !reducedTransparency;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      try {
        if (window.localStorage.getItem('dwp.ui.reducedMotion') === null) {
          setReducedMotion(media.matches);
        }
      } catch {
        setReducedMotion(media.matches);
      }
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    try {
      const query = window.matchMedia('(prefers-reduced-transparency: reduce)');
      const update = () => setOsReducedTransparency(query.matches);
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('dwp.ui.theme', preference);
      window.localStorage.setItem('dwp.ui.density', density);
    } catch {
      // Theme selection still works for this page when storage is unavailable.
    }
    document.documentElement.dataset.theme = mode;
    document.documentElement.dataset.density = density;
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
    document.documentElement.dataset.transparency = reducedTransparency ? 'reduced' : 'full';
    document.documentElement.dataset.refraction = refraction ? 'on' : 'off';
    document.documentElement.style.colorScheme = surfaceOf(mode);
    document.documentElement.lang = locale;
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.content = dwpCssVars(mode, density)['--dwp-meta-theme-color'] ?? '';
    }
  }, [density, locale, mode, preference, reducedMotion, reducedTransparency, refraction]);

  const variables = useMemo(
    () => dwpCssVars(mode, density, reducedTransparency),
    [density, mode, reducedTransparency],
  );
  useEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(variables)) {
      if (typeof value === 'string') root.style.setProperty(name, value);
    }
  }, [variables]);
  const config = useMemo(
    () => buildTheme(mode, density, reducedMotion, reducedTransparency),
    [density, mode, reducedMotion, reducedTransparency],
  );
  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      mode,
      density,
      reducedMotion,
      reducedTransparency,
      backdropSupported,
      refraction,
      refractionSupported,
      setPreference,
      setDensity,
      setReducedMotion: (value) => {
        setReducedMotion(value);
        try {
          window.localStorage.setItem('dwp.ui.reducedMotion', String(value));
        } catch {
          // Keep the in-memory preference if storage is unavailable.
        }
      },
      setReducedTransparency: (value) => {
        setTransparencyChoice(value);
        try {
          window.localStorage.setItem('dwp.ui.reducedTransparency', String(value));
        } catch {
          // Keep the in-memory preference if storage is unavailable.
        }
      },
      setRefraction: (value) => {
        setRefractionWanted(value);
        try {
          window.localStorage.setItem('dwp.ui.refraction', String(value));
        } catch {
          // Keep the in-memory preference if storage is unavailable.
        }
      },
    }),
    [
      backdropSupported,
      density,
      mode,
      preference,
      reducedMotion,
      reducedTransparency,
      refraction,
      refractionSupported,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider theme={config} locale={antdLocales[locale]}>
        <div className="dwp-root" style={variables}>
          {refraction ? <RefractionDefs /> : null}
          {children}
        </div>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}

export function useDwpTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useDwpTheme must be used within ThemeProvider');
  }
  return value;
}
