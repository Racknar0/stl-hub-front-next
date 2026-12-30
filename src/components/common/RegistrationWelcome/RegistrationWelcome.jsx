'use client';

import Dialog from '@mui/material/Dialog';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import ViewInArRounded from '@mui/icons-material/ViewInArRounded';
import { useRouter } from 'next/navigation';
import Button from '@/components/layout/Buttons/Button';
import { plansReturnTo, registrationReturnTo } from '@/helpers/authReturn.mjs';
import './RegistrationWelcome.scss';

export default function RegistrationWelcome({ isEn, returnTo, verifyEmail = false, giftDays }) {
    const router = useRouter();
    const homeHref = isEn ? '/en' : '/';
    const freeModelsHref = isEn ? '/en/free-3d-models' : '/modelos-3d-gratis';
    const destination = registrationReturnTo(returnTo, giftDays > 0);
    const backToPlans = plansReturnTo(destination);

    return (
        <Dialog
            open
            aria-labelledby="registration-welcome-title"
            aria-describedby="registration-welcome-description"
            onClose={(_, reason) => {
                if (reason === 'escapeKeyDown') router.replace(destination || homeHref);
            }}
            slotProps={{ paper: { className: 'registration-welcome' } }}
        >
            <div className="registration-welcome__icon" aria-hidden="true">
                <ViewInArRounded fontSize="inherit" />
            </div>
            <h2 id="registration-welcome-title">
                {isEn ? 'Your account is ready!' : '¡Tu cuenta está lista!'}
            </h2>
            <div id="registration-welcome-description" className="registration-welcome__description">
                <p>
                    {backToPlans
                        ? (isEn ? 'Return to your plan to review the total before paying.' : 'Vuelve a tu plan para revisar el total antes de pagar.')
                        : destination
                        ? (isEn ? 'Return to the model you chose to continue.' : 'Vuelve a la ficha del modelo que elegiste para continuar.')
                        : (isEn ? 'You can now download free models.' : 'Ya puedes descargar modelos gratis.')}
                </p>
                {verifyEmail && (
                    <p className="registration-welcome__note">
                        {isEn ? 'Check your inbox to verify your email.' : 'Revisa tu correo para verificar tu cuenta.'}
                    </p>
                )}
                {giftDays > 0 && (
                    <p className="registration-welcome__note">
                        {isEn ? `Your Premium access is active for ${giftDays} days.` : `¡Premium activado por ${giftDays} días!`}
                    </p>
                )}
            </div>
            <div className="registration-welcome__actions">
                <Button
                    href={destination || freeModelsHref}
                    replace
                    variant="purple"
                    className="registration-welcome__primary"
                >
                    {backToPlans
                        ? (isEn ? 'Continue with my plan' : 'Continuar con mi plan')
                        : destination
                        ? (isEn ? 'Back to model' : 'Volver al modelo')
                        : (isEn ? 'Browse free models' : 'Ver modelos gratis')}
                    <ArrowForwardRounded fontSize="small" aria-hidden="true" />
                </Button>
                <Button href={homeHref} replace className="registration-welcome__secondary">
                    {isEn ? 'Go to homepage' : 'Ir al inicio'}
                </Button>
            </div>
        </Dialog>
    );
}
