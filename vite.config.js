import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function getPackageName(id) {
  const normalized = id.replace(/\\/g, '/');
  const marker = '/node_modules/';
  const idx = normalized.lastIndexOf(marker);
  if (idx === -1) return null;
  const rest = normalized.slice(idx + marker.length);
  if (rest.startsWith('@')) {
    const parts = rest.split('/');
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
  }
  return rest.split('/')[0] || null;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const pkg = getPackageName(id);
          if (!pkg) return undefined;

          if (pkg === 'react' || pkg === 'react-dom' || pkg === 'react-router-dom') {
            return 'vendor-react';
          }
          if (pkg === '@reduxjs/toolkit' || pkg === 'react-redux') {
            return 'vendor-redux';
          }
          if (pkg === 'three') {
            return 'vendor-three';
          }
          if (pkg === '@react-three/fiber' || pkg === '@react-three/drei') {
            return 'vendor-r3f';
          }
          if (pkg === 'gsap') {
            return 'vendor-gsap';
          }
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/firebase/firestore') ||
            pkg === '@firebase/firestore' ||
            pkg === '@firebase/webchannel-wrapper'
          ) {
            return 'vendor-firebase-firestore';
          }
          if (pkg === 'firebase' || pkg.startsWith('@firebase/')) {
            return 'vendor-firebase-core';
          }
          return undefined;
        },
      },
    },
  },
});
