import React from 'react';
import Login from './Login';
import { buildNoindexMetadata } from '../noindexRouteMetadata';

export const metadata = buildNoindexMetadata('/login', 'Acceso | STL Gratis');

export default async function Page({ searchParams }) {
  return <Login returnTo={(await searchParams)?.returnTo} />;
}
