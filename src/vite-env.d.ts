/// <reference types="vite/client" />
/// <reference types="chrome" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

// Raw-string CSS imports (injected into the shadow root).
declare module '*.css?inline' {
  const css: string
  export default css
}
