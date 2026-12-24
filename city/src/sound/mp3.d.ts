// esbuild puts recordings into the script itself (--loader:.mp3=binary).
declare module '*.mp3' { const bytes: Uint8Array<ArrayBuffer>; export default bytes; }
