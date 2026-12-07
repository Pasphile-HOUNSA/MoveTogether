import type { SVGAttributes } from 'react';

/**
 * Emblème vectoriel officiel MoveTogether :
 * Deux voyageurs unis sur une même route dynamique en forme de « M ».
 */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
            {/* Deux voyageurs (conducteur & passager) */}
            <circle cx="9.5" cy="9.5" r="3.4" />
            <circle cx="30.5" cy="9.5" r="3.4" />
            {/* Route partagée en M */}
            <path d="M 7 31.5 L 7 17.2 C 7 15.1 9.5 14.0 11.1 15.4 L 20 23.4 L 28.9 15.4 C 30.5 14.0 33 15.1 33 17.2 L 33 31.5 C 33 32.9 31.9 34 30.5 34 C 29.1 34 28 32.9 28 31.5 L 28 22.8 L 21.7 28.5 C 20.7 29.4 19.3 29.4 18.3 28.5 L 12 22.8 L 12 31.5 C 12 32.9 10.9 34 9.5 34 C 8.1 34 7 32.9 7 31.5 Z" />
        </svg>
    );
}
