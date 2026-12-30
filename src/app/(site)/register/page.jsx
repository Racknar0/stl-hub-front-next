import React from 'react';
import Register from './Register';
import './register.scss';
import { buildNoindexMetadata } from '../noindexRouteMetadata';

export const metadata = buildNoindexMetadata('/register', 'Registro | STL Gratis');

export default async function Page({ searchParams }) {
  const params = await searchParams;
  return <Register returnTo={params?.returnTo} urlCode={typeof params?.code === 'string' ? params.code : ''} />;
}
