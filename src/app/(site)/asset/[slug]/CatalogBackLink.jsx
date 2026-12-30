'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import useStore from '@/store/useStore';
import { searchBeforeAsset } from '@/helpers/searchHistory.mjs';

export default function CatalogBackLink({ className, isEn, children }) {
    const router = useRouter();
    const userId = useStore(s => s.userId);
    const [source, setSource] = useState(null);
    useEffect(() => {
        setSource(searchBeforeAsset(window, userId));
    }, [userId]);

    function returnToResults(event) {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
        if (!searchBeforeAsset(window, userId)) return;
        event.preventDefault();
        router.back();
    }

    return (
        <Link href={source || (isEn ? '/en' : '/')} prefetch={false} className={className} onClick={returnToResults}>
            {children}
        </Link>
    );
}
