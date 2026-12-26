import { Redirect } from 'expo-router';
import React from 'react';
import { ComponentGalleryScreen } from '@/features/shared/ComponentGalleryScreen';

export default function ComponentGalleryRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }
  return <ComponentGalleryScreen />;
}
