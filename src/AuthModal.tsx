import React, { useEffect, useRef, useState } from 'react';
import { CustomerAuthResponse, GuestMergePayload } from './userSessionTypes';
import { ProcessStep, ProcessStepLoadingModal } from './ProcessStepLoadingModal';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
            }
          ) => void;
        };
      };
    };
  }
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  contextMessage?: string;
  guestMergePayload: GuestMergePayload;
  onClose: () => void;
  onAuthSuccess: (data: CustomerAuthResponse) => void;
}

let cachedGoogleClientId: string | null = null;

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  contextMessage,
  guestMergePayload,
  onClose,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(guestMergePayload.guestBuyerProfile.fullName || '');
  const [phone, setPhone] = useState(guestMergePayload.guestBuyerProfile.phone || '');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [googleClientId, setGoogleClientId] = useState(cachedGoogleClientId || '');
  const [isAuthConfigLoaded, setIsAuthConfigLoaded] = useState(cachedGoogleClientId !== null);
  const [isGoogleReady, setIsGoogleReady] = useState(false);
  const [pendingGoogleAuth, setPendingGoogleAuth] = useState<{
    credential: string;
    email: string;
    name: string;
  } | null>(null);
  const [googleSetupPassword, setGoogleSetupPassword] = useState('');
  const [googleSetupConfirm, setGoogleSetupConfirm] = useState('');
  const [googleSetupPhone, setGoogleSetupPhone] = useState('');

  // Email OTP Registration state
  const [registerOtpSent, setRegisterOtpSent] = useState(false);
  const [registerOtpCode, setRegisterOtpCode] = useState('');
  const [otpCooldownSec, setOtpCooldownSec] = useState(0);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [legalDocModal, setLegalDocModal] = useState<'terms' | 'privacy' | null>(null);

  // Forgot Password OTP state (3-step flow: request -> verify_otp -> change_password -> done)
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'verify_otp' | 'change_password' | 'done'>('request');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [authLoading, setAuthLoading] = useState<{
    badge: string;
    title: string;
    subtitle?: string;
    steps: ProcessStep[];
    currentStepIndex: number;
    progressPercent: number;
  } | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const guestPayloadRef = useRef<GuestMergePayload>(guestMergePayload);
  const onAuthSuccessRef = useRef(onAuthSuccess);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    guestPayloadRef.current = guestMergePayload;
  }, [guestMergePayload]);

  useEffect(() => {
    onAuthSuccessRef.current = onAuthSuccess;
    onCloseRef.current = onClose;
  }, [onAuthSuccess, onClose]);

  // Fetch public auth config once (cached across modal opens to prevent button flicker)
  useEffect(() => {
    if (!isOpen || cachedGoogleClientId !== null) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/config', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { googleEnabled?: boolean; googleClientId?: string };
        const resolvedId = data.googleEnabled && data.googleClientId ? data.googleClientId : '';
        cachedGoogleClientId = resolvedId;
        setGoogleClientId(resolvedId);
      } catch {
        // Ignore config error
      } finally {
        if (active) setIsAuthConfigLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen]);

  const showGoogleButton =
    isOpen &&
    Boolean(googleClientId) &&
    !pendingGoogleAuth &&
    !forgotMode &&
    !(mode === 'register' && registerOtpSent);

  // Load Google Identity Services script & render official button once per mount (prevents flicker)
  useEffect(() => {
    if (!showGoogleButton) {
      if (!isOpen) setIsGoogleReady(false);
      return;
    }

    let cancelled = false;
    const renderGoogleButton = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      // If the Google button iframe is already mounted in this container, don't wipe or re-render it
      if (googleBtnRef.current.childElementCount > 0) {
        setIsGoogleReady(true);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        auto_select: false,
        cancel_on_tap_outside: true,
        callback: async (response: { credential?: string }) => {
          if (!response.credential) {
            setErrorMsg('Google sign-in was cancelled.');
            return;
          }
          setErrorMsg('');
          setIsSubmitting(true);
          setAuthLoading({
            badge: 'GOOGLE AUTHENTICATION',
            title: 'SIGNING IN WITH GOOGLE',
            subtitle: 'Verifying your Google identity...',
            steps: [
              { label: 'Verifying Google ID token', detail: 'Checking cryptographic signature...' },
              { label: 'Syncing account & saved vehicles', detail: 'Loading your JMC CarMoto profile...' },
              { label: 'Opening secure session', detail: 'Finalizing sign-in...' },
            ],
            currentStepIndex: 0,
            progressPercent: 30,
          });
          try {
            setAuthLoading((prev) =>
              prev ? { ...prev, currentStepIndex: 1, progressPercent: 65 } : prev
            );
            const res = await fetch('/api/auth/google', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({
                credential: response.credential,
                ...guestPayloadRef.current,
              }),
            });
            const data = (await res.json()) as CustomerAuthResponse;
            if (res.ok && data.needsPasswordSetup && data.pendingGoogleProfile) {
              setAuthLoading(null);
              setPendingGoogleAuth({
                credential: response.credential,
                email: data.pendingGoogleProfile.email,
                name: data.pendingGoogleProfile.name,
              });
              setGoogleSetupPassword('');
              setGoogleSetupConfirm('');
              setGoogleSetupPhone(guestPayloadRef.current.guestBuyerProfile.phone || '');
              return;
            }
            if (!res.ok || !data.authenticated) {
              setAuthLoading(null);
              setErrorMsg(data.error || 'Google sign-in failed. Please try again.');
              return;
            }
            setAuthLoading((prev) =>
              prev ? { ...prev, currentStepIndex: 2, progressPercent: 100 } : prev
            );
            await new Promise((r) => window.setTimeout(r, 260));
            setAuthLoading(null);
            onAuthSuccessRef.current(data);
            onCloseRef.current();
          } catch {
            setAuthLoading(null);
            setErrorMsg('Network error while verifying Google sign-in.');
          } finally {
            setIsSubmitting(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(380, Math.max(260, googleBtnRef.current.clientWidth || 360)),
      });
      setIsGoogleReady(true);
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (existingScript) {
        existingScript.addEventListener('load', renderGoogleButton, { once: true });
      } else {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = renderGoogleButton;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [showGoogleButton, googleClientId, isOpen]);

  // Countdown timer for OTP resend cooldown
  useEffect(() => {
    if (otpCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldownSec]);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg('');
      setInfoMsg('');
      setPassword('');
      setPendingGoogleAuth(null);
      setGoogleSetupPassword('');
      setGoogleSetupConfirm('');
      setRegisterOtpSent(false);
      setRegisterOtpCode('');
      setAgreedToTerms(false);
      setLegalDocModal(null);
      setForgotMode(false);
      setForgotStep('request');
      setForgotOtpCode('');
      setForgotResetToken('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setOtpCooldownSec(0);
      if (guestMergePayload.guestBuyerProfile.email && !email) {
        setEmail(guestMergePayload.guestBuyerProfile.email);
      }
      if (guestMergePayload.guestBuyerProfile.fullName && !fullName) {
        setFullName(guestMergePayload.guestBuyerProfile.fullName);
      }
      if (guestMergePayload.guestBuyerProfile.phone && !phone) {
        setPhone(guestMergePayload.guestBuyerProfile.phone);
      }
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasSpecialChar = (val: string) => /[^A-Za-z0-9\s]/.test(val);

  const handleCompleteGoogleRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleAuth) return;
    setErrorMsg('');

    if (googleSetupPassword.length < 8 || !hasSpecialChar(googleSetupPassword)) {
      setErrorMsg(
        'Password must be at least 8 characters and include at least 1 special character (e.g. !@#$%^&*).'
      );
      return;
    }
    if (googleSetupPassword !== googleSetupConfirm) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    setIsSubmitting(true);
    setAuthLoading({
      badge: 'ACCOUNT REGISTRATION',
      title: 'CREATING YOUR ACCOUNT',
      subtitle: pendingGoogleAuth.email,
      steps: [
        { label: 'Securing your password', detail: 'Applying scrypt hash & linking Google ID...' },
        { label: 'Creating account & syncing saves', detail: 'Saving profile to Turso Cloud...' },
        { label: 'Signing you in', detail: 'Establishing encrypted session...' },
      ],
      currentStepIndex: 0,
      progressPercent: 28,
    });
    try {
      setAuthLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 64 } : prev
      );
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          credential: pendingGoogleAuth.credential,
          password: googleSetupPassword,
          fullName: pendingGoogleAuth.name,
          phone: googleSetupPhone.trim(),
          ...guestPayloadRef.current,
        }),
      });
      const data = (await res.json()) as CustomerAuthResponse;
      if (!res.ok || !data.authenticated) {
        setAuthLoading(null);
        setErrorMsg(data.error || 'Could not complete registration. Please try again.');
        return;
      }
      setAuthLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 2, progressPercent: 100 } : prev
      );
      await new Promise((r) => window.setTimeout(r, 280));
      setAuthLoading(null);
      setPendingGoogleAuth(null);
      onAuthSuccessRef.current(data);
      onCloseRef.current();
    } catch {
      setAuthLoading(null);
      setErrorMsg('Network error while completing Google registration.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestEmailOtp = async (purpose: 'register' | 'reset_password', targetEmail: string) => {
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: targetEmail,
          purpose,
          fullName: purpose === 'register' ? fullName.trim() : undefined,
        }),
      });
      const data = (await res.json()) as {
        sent?: boolean;
        cooldownSeconds?: number;
        retryAfterSec?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.sent) {
        if (data.retryAfterSec) setOtpCooldownSec(data.retryAfterSec);
        setErrorMsg(data.error || 'Could not send verification code. Please try again.');
        return false;
      }
      setOtpCooldownSec(data.cooldownSeconds || 60);
      setInfoMsg(data.message || 'A 6-digit verification code has been sent to your email.');
      return true;
    } catch {
      setErrorMsg('Network error while sending verification code. Please try again.');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    // Step 1: Request 6-digit OTP email
    if (forgotStep === 'request') {
      setAuthLoading({
        badge: 'PASSWORD RECOVERY',
        title: 'SENDING RESET OTP',
        subtitle: trimmedEmail,
        steps: [
          { label: 'Generating 6-digit one-time passcode', detail: 'Securing salted OTP hash...' },
          { label: 'Sending JMC CarMoto email', detail: 'Delivering code to your inbox...' },
        ],
        currentStepIndex: 0,
        progressPercent: 40,
      });
      const ok = await requestEmailOtp('reset_password', trimmedEmail);
      setAuthLoading(null);
      if (ok) {
        setForgotOtpCode('');
        setForgotResetToken('');
        setForgotStep('verify_otp');
      }
      return;
    }

    // Step 2: Verify 6-digit OTP & obtain short-lived reset token
    if (forgotStep === 'verify_otp') {
      const cleanCode = forgotOtpCode.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        setErrorMsg('Please enter the 6-digit verification code sent to your email.');
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await fetch('/api/auth/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            email: trimmedEmail,
            purpose: 'reset_password',
            otpCode: cleanCode,
          }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          resetToken?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.verified || !data.resetToken) {
          setErrorMsg(data.error || 'Invalid or expired code. Please try again.');
          return;
        }
        setForgotResetToken(data.resetToken);
        setForgotNewPassword('');
        setForgotConfirmPassword('');
        setInfoMsg(data.message || 'Code verified! Now create your new password.');
        setForgotStep('change_password');
      } catch {
        setErrorMsg('Network error while verifying code. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Step 3: Change password using verified reset token
    if (forgotStep === 'change_password') {
      if (forgotNewPassword.length < 8 || !hasSpecialChar(forgotNewPassword)) {
        setErrorMsg(
          'New password must be at least 8 characters and include at least 1 special character (e.g. !@#$%^&*).'
        );
        return;
      }
      if (forgotNewPassword !== forgotConfirmPassword) {
        setErrorMsg('Passwords do not match. Please re-enter.');
        return;
      }

      setIsSubmitting(true);
      setAuthLoading({
        badge: 'PASSWORD CHANGE',
        title: 'UPDATING YOUR PASSWORD',
        subtitle: trimmedEmail,
        steps: [
          { label: 'Verifying reset authorization', detail: 'Validating one-time reset token...' },
          { label: 'Securing new password', detail: 'Applying scrypt hash & syncing to Turso Cloud...' },
          { label: 'Revoking old sessions', detail: 'Sending security confirmation email...' },
        ],
        currentStepIndex: 0,
        progressPercent: 30,
      });
      try {
        setAuthLoading((prev) =>
          prev ? { ...prev, currentStepIndex: 1, progressPercent: 68 } : prev
        );
        const res = await fetch('/api/auth/password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            email: trimmedEmail,
            resetToken: forgotResetToken,
            newPassword: forgotNewPassword,
          }),
        });
        const data = (await res.json()) as { success?: boolean; message?: string; error?: string };
        if (!res.ok || !data.success) {
          setAuthLoading(null);
          setErrorMsg(data.error || 'Could not update password. Please request a new code.');
          return;
        }
        setAuthLoading((prev) =>
          prev ? { ...prev, currentStepIndex: 2, progressPercent: 100 } : prev
        );
        await new Promise((r) => window.setTimeout(r, 260));
        setAuthLoading(null);
        setForgotOtpCode('');
        setForgotResetToken('');
        setForgotNewPassword('');
        setForgotConfirmPassword('');
        setPassword('');
        setForgotStep('done');
      } catch {
        setAuthLoading(null);
        setErrorMsg('Network error while updating password. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'register' && !hasSpecialChar(password)) {
      setErrorMsg(
        'Password must include at least 1 special character (e.g. !@#$%^&*).'
      );
      return;
    }

    // Step 1 of email registration: require Terms agreement, then send 6-digit OTP
    if (mode === 'register' && !registerOtpSent) {
      if (!agreedToTerms) {
        setErrorMsg(
          'Please agree to the Terms & Conditions and Privacy Policy to create an account.'
        );
        return;
      }
      const ok = await requestEmailOtp('register', trimmedEmail);
      if (ok) {
        setRegisterOtpCode('');
        setRegisterOtpSent(true);
      }
      return;
    }

    // Step 2 of email registration: verify 6-digit code before submitting
    const cleanRegOtp = registerOtpCode.replace(/\s+/g, '');
    if (mode === 'register' && !/^\d{6}$/.test(cleanRegOtp)) {
      setErrorMsg('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsSubmitting(true);
    const isRegisterMode = mode === 'register';
    setAuthLoading({
      badge: isRegisterMode ? 'ACCOUNT REGISTRATION' : 'RIDER AUTHENTICATION',
      title: isRegisterMode ? 'CREATING YOUR ACCOUNT' : 'SIGNING IN TO ACCOUNT',
      subtitle: trimmedEmail,
      steps: isRegisterMode
        ? [
            { label: 'Verifying email OTP code', detail: 'Confirming real email ownership...' },
            { label: 'Creating account & syncing saves', detail: 'Saving profile to database...' },
            { label: 'Signing you in', detail: 'Establishing encrypted session...' },
          ]
        : [
            { label: 'Verifying credentials', detail: 'Authenticating email & password...' },
            { label: 'Loading favorites & profile', detail: 'Syncing your saved vehicles...' },
            { label: 'Opening secure session', detail: 'Almost ready...' },
          ],
      currentStepIndex: 0,
      progressPercent: 28,
    });
    try {
      setAuthLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 64 } : prev
      );
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? {
              email: trimmedEmail,
              password,
              fullName: fullName.trim(),
              phone: phone.trim(),
              otpCode: cleanRegOtp,
              ...guestMergePayload,
            }
          : {
              email: trimmedEmail,
              password,
              ...guestMergePayload,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as CustomerAuthResponse;
      if (!res.ok || !data.authenticated) {
        setAuthLoading(null);
        setErrorMsg(data.error || 'Authentication failed. Please try again.');
        return;
      }

      setAuthLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 2, progressPercent: 100 } : prev
      );
      await new Promise((r) => window.setTimeout(r, 260));
      setAuthLoading(null);
      onAuthSuccess(data);
      onClose();
    } catch {
      setAuthLoading(null);
      setErrorMsg('Network error while connecting to the server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-[2px] flex items-start justify-center p-4 pt-10 sm:pt-16 pb-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Sign in to JMC CarMoto' : 'Create JMC CarMoto Account'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#FFFFFF] border-2 border-[#111111] shadow-[8px_8px_0px_#111111] overflow-hidden">
        {/* Top Motorsport Header */}
        <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between border-b-2 border-primary-container">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary-container text-[22px]">
              {forgotMode
                ? 'lock_reset'
                : registerOtpSent
                  ? 'mark_email_read'
                  : mode === 'login'
                    ? 'login'
                    : 'person_add'}
            </span>
            <div>
              <h2 className="font-anton text-[22px] uppercase tracking-wide leading-none">
                {pendingGoogleAuth
                  ? 'SET ACCOUNT PASSWORD'
                  : forgotMode
                    ? 'RESET PASSWORD'
                    : registerOtpSent
                      ? 'VERIFY YOUR EMAIL'
                      : mode === 'login'
                        ? 'RIDER SIGN IN'
                        : 'CREATE ACCOUNT'}
              </h2>
              <p className="font-space text-[10px] uppercase tracking-widest text-[#A1A1AA] mt-0.5">
                {pendingGoogleAuth
                  ? 'FINISH LINKING YOUR GOOGLE ACCOUNT'
                  : forgotMode
                    ? 'VERIFY EMAIL OTP TO SET A NEW PASSWORD'
                    : registerOtpSent
                      ? 'ENTER THE 6-DIGIT CODE SENT TO YOUR INBOX'
                      : 'SYNC FAVORITES, PROFILE & SAVED SEARCHES'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#A1A1AA] hover:text-white p-1 transition-colors cursor-pointer"
            aria-label="Close authentication modal"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {pendingGoogleAuth ? (
          <form onSubmit={handleCompleteGoogleRegistration} className="p-5 space-y-3.5">
            <div className="p-3 bg-[#F4F4F5] border-l-4 border-[#4285F4] flex items-center gap-3">
              <div className="w-9 h-9 bg-white border border-[#E5E7EB] flex items-center justify-center shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="font-hanken text-[13px] font-bold text-[#111111] truncate">
                  {pendingGoogleAuth.name || 'Google Account'}
                </p>
                <p className="font-hanken text-[12px] text-[#52525B] truncate">
                  {pendingGoogleAuth.email}
                </p>
              </div>
            </div>

            <p className="font-hanken text-[12.5px] text-[#52525B] leading-snug">
              Create a password so you can sign in anytime using <strong>either Google or Email &amp; Password</strong> (including on mobile devices).
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="px-3 py-2 bg-red-50 border border-red-300 text-red-700 font-hanken text-[12px] flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px] shrink-0">error</span>
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                Create Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoFocus
                  value={googleSetupPassword}
                  onChange={(e) => setGoogleSetupPassword(e.target.value)}
                  placeholder="8+ chars with 1 special character (e.g. !@#$%)"
                  autoComplete="new-password"
                  className="w-full h-10 px-3 pr-10 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              <p className="font-hanken text-[11px] text-[#71717A] mt-1">
                Must be 8+ characters and include at least 1 special character (!@#$%^&amp;*).
              </p>
            </div>

            <div>
              <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                Confirm Password *
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={128}
                value={googleSetupConfirm}
                onChange={(e) => setGoogleSetupConfirm(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
              />
            </div>

            <div>
              <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                Mobile Number (Optional)
              </label>
              <input
                type="tel"
                value={googleSetupPhone}
                onChange={(e) => setGoogleSetupPhone(e.target.value)}
                placeholder="09XX XXX XXXX"
                maxLength={40}
                autoComplete="tel"
                className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 bg-[#111111] hover:bg-primary-container disabled:opacity-60 text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isSubmitting ? 'CREATING ACCOUNT...' : 'COMPLETE REGISTRATION'}</span>
              <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingGoogleAuth(null);
                setErrorMsg('');
              }}
              className="w-full py-1.5 font-space text-[10.5px] font-bold uppercase tracking-wider text-[#71717A] hover:text-[#111111] transition-colors cursor-pointer"
            >
              ← Use a different account
            </button>
          </form>
        ) : forgotMode ? (
          <form onSubmit={handleForgotPasswordSubmit} className="p-5 space-y-3.5">
            {/* 3-Step Visual Stepper */}
            {forgotStep !== 'done' && (
              <div className="grid grid-cols-3 gap-1.5 pb-1">
                {[
                  { key: 'request', num: '1', label: 'Email' },
                  { key: 'verify_otp', num: '2', label: 'Verify OTP' },
                  { key: 'change_password', num: '3', label: 'New Password' },
                ].map((step, idx) => {
                  const currentIdx =
                    forgotStep === 'request' ? 0 : forgotStep === 'verify_otp' ? 1 : 2;
                  const isDone = idx < currentIdx;
                  const isActive = idx === currentIdx;
                  return (
                    <div
                      key={step.key}
                      className={`px-2 py-1.5 border text-center transition-colors ${
                        isActive
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : isDone
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-[#F7F7F8] border-[#E5E7EB] text-[#71717A]'
                      }`}
                    >
                      <span className="font-space text-[9.5px] font-extrabold uppercase tracking-wider">
                        {isDone ? '✓ ' : `${step.num}. `}
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {infoMsg && forgotStep !== 'done' && (
              <div className="px-3 py-2 bg-emerald-50 border border-emerald-300 text-emerald-800 font-hanken text-[12px] flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                  mark_email_read
                </span>
                <span>{infoMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="px-3 py-2 bg-red-50 border border-red-300 text-red-700 font-hanken text-[12px] flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px] shrink-0">error</span>
                <span>{errorMsg}</span>
              </div>
            )}

            {forgotStep === 'request' ? (
              <>
                <p className="font-hanken text-[12.5px] text-[#52525B] leading-relaxed">
                  Enter the email address linked to your JMC CarMoto account. We&apos;ll send a{' '}
                  <strong>6-digit one-time passcode</strong> to verify your identity before you
                  change your password.
                </p>

                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rider@example.com"
                    maxLength={120}
                    autoComplete="email"
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 bg-[#111111] hover:bg-primary-container disabled:opacity-60 text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isSubmitting ? 'SENDING CODE...' : 'SEND 6-DIGIT RESET CODE'}</span>
                  <span className="material-symbols-outlined text-[17px]">mail</span>
                </button>
              </>
            ) : forgotStep === 'verify_otp' ? (
              <>
                <div className="p-3 bg-[#F4F4F5] border-l-4 border-primary-container flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                      OTP CODE SENT TO
                    </p>
                    <p className="font-hanken text-[13px] font-bold text-[#111111] truncate">
                      {email.trim().toLowerCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting || otpCooldownSec > 0}
                    onClick={() => requestEmailOtp('reset_password', email.trim().toLowerCase())}
                    className="shrink-0 px-2.5 py-1.5 bg-[#FFFFFF] border border-[#D4D4D8] hover:border-[#111111] disabled:opacity-50 font-space text-[10px] font-extrabold uppercase tracking-wider text-[#111111] cursor-pointer"
                  >
                    {otpCooldownSec > 0 ? `RESEND (${otpCooldownSec}s)` : 'RESEND CODE'}
                  </button>
                </div>

                <p className="font-hanken text-[12.5px] text-[#52525B] leading-relaxed">
                  Enter the 6-digit code from your <strong>JMC CarMoto</strong> email to continue to
                  the password change step.
                </p>

                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                    6-Digit Verification Code *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    autoFocus
                    maxLength={6}
                    value={forgotOtpCode}
                    onChange={(e) => setForgotOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full h-12 px-3 bg-[#FFFFFF] border-2 border-[#111111] focus:border-primary-container focus:outline-none font-mono text-[22px] font-extrabold tracking-[0.45em] text-center text-[#111111]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || forgotOtpCode.length < 6}
                  className="w-full h-11 bg-[#111111] hover:bg-primary-container disabled:opacity-60 text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isSubmitting ? 'VERIFYING CODE...' : 'VERIFY CODE & CONTINUE'}</span>
                  <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('request');
                    setForgotOtpCode('');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="w-full py-1 font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  Use a different email address
                </button>
              </>
            ) : forgotStep === 'change_password' ? (
              <>
                <div className="p-3 bg-emerald-50 border-l-4 border-emerald-600 flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[18px] text-emerald-700 shrink-0">
                    verified_user
                  </span>
                  <div className="min-w-0">
                    <p className="font-space text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                      EMAIL VERIFIED
                    </p>
                    <p className="font-hanken text-[12.5px] font-bold text-[#111111] truncate">
                      {email.trim().toLowerCase()}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoFocus
                      minLength={8}
                      maxLength={128}
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      placeholder="Enter your new password"
                      autoComplete="new-password"
                      className="w-full h-10 px-3 pr-10 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                    Confirm New Password *
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    value={forgotConfirmPassword}
                    onChange={(e) => setForgotConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
                  />
                </div>

                {/* Live Password Policy Checklist */}
                <div className="p-3 bg-[#FAFAFA] border border-[#E5E7EB] space-y-1.5">
                  <p className="font-space text-[9.5px] font-extrabold uppercase tracking-wider text-[#52525B]">
                    PASSWORD REQUIREMENTS
                  </p>
                  {[
                    {
                      ok: forgotNewPassword.length >= 8,
                      text: 'At least 8 characters',
                    },
                    {
                      ok: hasSpecialChar(forgotNewPassword),
                      text: 'At least 1 special character (!@#$%^&*)',
                    },
                    {
                      ok:
                        forgotNewPassword.length > 0 &&
                        forgotNewPassword === forgotConfirmPassword,
                      text: 'Passwords match',
                    },
                  ].map((rule) => (
                    <div
                      key={rule.text}
                      className={`flex items-center gap-1.5 font-hanken text-[11.5px] ${
                        rule.ok ? 'text-emerald-700 font-semibold' : 'text-[#71717A]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {rule.ok ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                      <span>{rule.text}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    forgotNewPassword.length < 8 ||
                    !hasSpecialChar(forgotNewPassword) ||
                    forgotNewPassword !== forgotConfirmPassword
                  }
                  className="w-full h-11 bg-[#111111] hover:bg-primary-container disabled:opacity-60 text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isSubmitting ? 'UPDATING PASSWORD...' : 'UPDATE PASSWORD'}</span>
                  <span className="material-symbols-outlined text-[17px]">lock_reset</span>
                </button>
              </>
            ) : (
              /* Step 4: Done Confirmation */
              <div className="py-3 text-center space-y-3.5">
                <div className="w-14 h-14 mx-auto bg-emerald-50 border-2 border-emerald-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[32px] text-emerald-700">
                    check_circle
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="font-anton text-[22px] uppercase tracking-wide text-[#111111]">
                    PASSWORD UPDATED
                  </h3>
                  <p className="font-hanken text-[12.5px] text-[#52525B] leading-relaxed">
                    Your password for <strong>{email.trim().toLowerCase()}</strong> has been
                    changed and older sessions were signed out. A confirmation email has been sent
                    to your inbox.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setForgotStep('request');
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('Sign in below with your new password.');
                  }}
                  className="w-full h-11 bg-[#111111] hover:bg-primary-container text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>SIGN IN WITH NEW PASSWORD</span>
                  <span className="material-symbols-outlined text-[17px]">login</span>
                </button>
              </div>
            )}

            {forgotStep !== 'done' && (
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setForgotStep('request');
                  setForgotOtpCode('');
                  setForgotResetToken('');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className="w-full py-1.5 font-space text-[10.5px] font-bold uppercase tracking-wider text-[#71717A] hover:text-[#111111] transition-colors cursor-pointer"
              >
                ← Back to Sign In
              </button>
            )}
          </form>
        ) : (
        <>
        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-2 border-b border-[#E5E7EB] bg-[#F7F7F8]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setRegisterOtpSent(false);
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={`py-2.5 font-space text-[11px] font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#FFFFFF] text-[#111111] border-primary-container'
                : 'text-[#71717A] border-transparent hover:text-[#111111]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setRegisterOtpSent(false);
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={`py-2.5 font-space text-[11px] font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#FFFFFF] text-[#111111] border-primary-container'
                : 'text-[#71717A] border-transparent hover:text-[#111111]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {contextMessage && (
            <div className="px-3 py-2 bg-[#F4F4F5] border-l-2 border-primary-container font-hanken text-[12px] text-[#27272A]">
              {contextMessage}
            </div>
          )}

          {infoMsg && (
            <div className="px-3 py-2 bg-emerald-50 border border-emerald-300 text-emerald-800 font-hanken text-[12px] flex items-start gap-2">
              <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                check_circle
              </span>
              <span>{infoMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="px-3 py-2 bg-red-50 border border-red-300 text-red-700 font-hanken text-[12px] flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] shrink-0">error</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'register' && registerOtpSent ? (
            <div className="space-y-3.5">
              <div className="p-3 bg-[#F4F4F5] border-l-4 border-primary-container flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    VERIFICATION CODE SENT TO
                  </p>
                  <p className="font-hanken text-[13px] font-bold text-[#111111] truncate">
                    {email.trim().toLowerCase()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting || otpCooldownSec > 0}
                  onClick={() => requestEmailOtp('register', email.trim().toLowerCase())}
                  className="shrink-0 px-2.5 py-1.5 bg-[#FFFFFF] border border-[#D4D4D8] hover:border-[#111111] disabled:opacity-50 font-space text-[10px] font-extrabold uppercase tracking-wider text-[#111111] cursor-pointer"
                >
                  {otpCooldownSec > 0 ? `RESEND (${otpCooldownSec}s)` : 'RESEND CODE'}
                </button>
              </div>

              <p className="font-hanken text-[12.5px] text-[#52525B] leading-relaxed">
                Check your inbox (and spam folder) for your <strong>JMC CarMoto</strong> 6-digit
                code to verify your real email and finish creating your account.
              </p>

              <div>
                <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                  6-Digit Verification Code *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  autoFocus
                  maxLength={6}
                  value={registerOtpCode}
                  onChange={(e) => setRegisterOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-12 px-3 bg-[#FFFFFF] border-2 border-[#111111] focus:border-primary-container focus:outline-none font-mono text-[22px] font-extrabold tracking-[0.45em] text-center text-[#111111]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 bg-[#111111] hover:bg-primary-container disabled:opacity-60 text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isSubmitting ? 'VERIFYING...' : 'VERIFY CODE & CREATE ACCOUNT'}</span>
                <span className="material-symbols-outlined text-[17px]">verified_user</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRegisterOtpSent(false);
                  setRegisterOtpCode('');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className="w-full py-1.5 font-space text-[10.5px] font-bold uppercase tracking-wider text-[#71717A] hover:text-[#111111] transition-colors cursor-pointer"
              >
                ← Edit email or account details
              </button>
            </div>
          ) : (
          <>
          <div className="space-y-3">
            {!isAuthConfigLoaded ? (
              <div className="w-full h-[44px] bg-[#F4F4F5] border border-[#E5E7EB] flex items-center justify-center font-space text-[10.5px] font-bold uppercase tracking-wider text-[#71717A]">
                Loading Google Sign-In...
              </div>
            ) : googleClientId ? (
              <div className="relative w-full h-[44px] flex items-center justify-center overflow-hidden">
                <div ref={googleBtnRef} className="w-full flex justify-center" />
                {!isGoogleReady && (
                  <div className="absolute inset-0 bg-[#F4F4F5] border border-[#E5E7EB] flex items-center justify-center font-space text-[10.5px] font-bold uppercase tracking-wider text-[#71717A]">
                    Loading Google Sign-In...
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setErrorMsg(
                    'Google Sign-In is almost ready: add your free GOOGLE_CLIENT_ID from Google Cloud Console into .env and restart the server.'
                  )
                }
                className="w-full h-11 bg-[#FFFFFF] hover:bg-[#F9FAFB] border-2 border-[#111111] text-[#111111] font-space font-bold text-[11.5px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            )}

            <div className="relative flex items-center justify-center">
              <div className="w-full border-t border-[#E5E7EB]" />
              <span className="px-2.5 bg-[#FFFFFF] font-space text-[10px] font-bold uppercase tracking-widest text-[#9CA3AF] shrink-0">
                {mode === 'register' ? 'OR VERIFY WITH REAL EMAIL' : 'OR WITH EMAIL'}
              </span>
              <div className="w-full border-t border-[#E5E7EB]" />
            </div>
          </div>

          <div
            aria-hidden={mode !== 'register'}
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
              mode === 'register'
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none !mt-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-0.5">
                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Juan Dela Cruz"
                    maxLength={100}
                    autoComplete="name"
                    tabIndex={mode === 'register' ? 0 : -1}
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    maxLength={40}
                    autoComplete="tel"
                    tabIndex={mode === 'register' ? 0 : -1}
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rider@example.com"
              maxLength={120}
              autoComplete="email"
              className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B]">
                Password *
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setForgotStep('request');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="font-space text-[10px] font-bold uppercase tracking-wider text-primary-container hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'register'
                    ? '8+ chars with 1 special character (e.g. !@#$%)'
                    : 'Enter your password'
                }
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                className="w-full h-10 px-3 pr-10 bg-[#FFFFFF] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            {mode === 'register' && (
              <p className="font-hanken text-[11px] text-[#71717A] mt-1">
                Must be 8+ characters and include at least 1 special character (!@#$%^&amp;*). A 6-digit
                OTP will be emailed to confirm your address.
              </p>
            )}
          </div>

          {mode === 'register' && (
            <label className="flex items-start gap-2.5 px-3 py-2.5 bg-[#FAFAFA] border border-[#E5E7EB] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => {
                  setAgreedToTerms(e.target.checked);
                  if (e.target.checked && errorMsg.includes('Terms')) setErrorMsg('');
                }}
                className="mt-0.5 w-4 h-4 accent-[#DC2626] shrink-0 cursor-pointer"
              />
              <span className="font-hanken text-[12px] text-[#3F3F46] leading-snug">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalDocModal('terms');
                  }}
                  className="font-bold text-[#111111] underline hover:text-primary-container cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalDocModal('privacy');
                  }}
                  className="font-bold text-[#111111] underline hover:text-primary-container cursor-pointer"
                >
                  Privacy Policy
                </button>{' '}
                of JMC CarMoto.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={isSubmitting || (mode === 'register' && !agreedToTerms)}
            className="w-full h-11 bg-[#111111] hover:bg-primary-container disabled:opacity-60 text-white font-space font-extrabold text-[12px] uppercase tracking-widest transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {isSubmitting
                ? mode === 'login'
                  ? 'SIGNING IN...'
                  : 'SENDING CODE...'
                : mode === 'login'
                  ? 'SIGN IN TO ACCOUNT'
                  : 'SEND EMAIL VERIFICATION CODE'}
            </span>
            <span className="material-symbols-outlined text-[17px]">
              {mode === 'login' ? 'arrow_forward' : 'mail'}
            </span>
          </button>
          </>
          )}

          <p className="font-hanken text-[11px] text-[#71717A] text-center pt-1">
            Protected with HttpOnly encrypted sessions and Turso Cloud sync.
          </p>
        </form>
        </>
        )}
      </div>

      {legalDocModal && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={legalDocModal === 'terms' ? 'Terms and Conditions' : 'Privacy Policy'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLegalDocModal(null);
          }}
        >
          <div className="w-full max-w-md bg-white border-2 border-[#111111] shadow-[8px_8px_0px_#111111] overflow-hidden">
            <div className="bg-[#111111] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-primary-container">
              <h3 className="font-anton text-[20px] uppercase tracking-wide leading-none">
                {legalDocModal === 'terms' ? 'TERMS & CONDITIONS' : 'PRIVACY POLICY'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDocModal(null)}
                aria-label="Close legal dialog"
                className="text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-3 font-hanken text-[12.5px] text-[#3F3F46] leading-relaxed">
              {legalDocModal === 'terms' ? (
                <>
                  <p>
                    By creating a <strong>JMC CarMoto</strong> account, you confirm that you are
                    providing a real email address and accurate contact information for showroom
                    inquiries, bookings, and saved vehicle lists.
                  </p>
                  <p>
                    Vehicle pricing, specifications, and availability listed on JMC CarMoto are
                    subject to change upon physical showroom inspection and official unit release.
                  </p>
                  <p>
                    You are responsible for keeping your account password confidential. Accounts
                    used for spam, fake inquiries, or abuse may be suspended.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>JMC CarMoto</strong> collects your name, email address, phone number,
                    saved vehicles, and booking details solely to manage your buyer account and
                    respond to your showroom inquiries.
                  </p>
                  <p>
                    Passwords are encrypted using salted <code>scrypt</code> hashing, sessions are
                    protected with HttpOnly cookies, and we never sell or share your personal data
                    with third-party marketers.
                  </p>
                  <p>
                    You can update your profile or permanently delete your account and saved data
                    anytime from your Buyer Account settings.
                  </p>
                </>
              )}
            </div>
            <div className="px-5 py-3 bg-[#FAFAFA] border-t border-[#E5E7EB] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAgreedToTerms(true);
                  setLegalDocModal(null);
                }}
                className="px-4 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
              >
                I AGREE &amp; CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {authLoading && (
        <ProcessStepLoadingModal
          isOpen
          badge={authLoading.badge}
          title={authLoading.title}
          subtitle={authLoading.subtitle}
          steps={authLoading.steps}
          currentStepIndex={authLoading.currentStepIndex}
          progressPercent={authLoading.progressPercent}
        />
      )}
    </div>
  );
};
