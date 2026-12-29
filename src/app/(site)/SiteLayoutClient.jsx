'use client';
import React, { useEffect } from 'react';
import Layout from '../../components/layout/Layout/Layout';
import { usePathname } from 'next/navigation';
import HttpService from '@/services/HttpService';
import useStore from '@/store/useStore';
import { PromoProvider } from '@/hooks/usePromo';
import { GoogleOAuthProvider } from '@react-oauth/google';
import ClientTracker from '../../components/common/ClientTracker/ClientTracker';

import { getCommerceContext } from '@/helpers/commerce';

export default function SiteLayoutClient({ children }) {
  const pathname = usePathname();
  const roleId = useStore((s) => s.roleId);
  const hydrated = useStore((s) => s.hydrated);
  const hydrateToken = useStore((s) => s.hydrateToken);

  useEffect(() => {
    hydrateToken();
  }, [hydrateToken]);

  useEffect(() => {
    if (!hydrated) return;

    // Excluir administradores y páginas del dashboard
    if (roleId === 2 || String(pathname).startsWith('/dashboard')) {
      return;
    }

    const recordVisit = async () => {
      try {
        const { anonId: visitorId, sessionId } = getCommerceContext();
        if (!visitorId || !sessionId) return;

        const http = new HttpService();
        await http.postData('/track/site-visit', { 
          path: pathname,
          sessionId,
          visitorId
        });
      } catch (e) {
        // Ignorar errores silenciosamente para no romper la UX
      }
    };
    recordVisit();
  }, [pathname, roleId, hydrated]);

  const isDashboard = pathname?.startsWith('/dashboard');

  // Dashboard: no usar Layout público (Header/Footer)
  if (isDashboard) {
    return (
      <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID}>
        {children}
      </GoogleOAuthProvider>
    );
  }

  // Público: usar Layout con Header/Footer
  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID}>
      <PromoProvider>
        <ClientTracker />
        {/* Sin <Suspense> aquí: con uno, un notFound() de la página se queda
            dentro y la respuesta sale 200 con el body vacío en vez de 404.
            Quien use useSearchParams() debe llevar su propio Suspense. */}
        <Layout>
          {children}
        </Layout>
      </PromoProvider>
    </GoogleOAuthProvider>
  );
}
