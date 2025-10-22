import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Mail, ArrowRight, RotateCcw } from 'lucide-react';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const VerifyEmail = () => {
  const { verifyEmail, resendOTP, loading } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const email = searchParams.get('email') || '';
  const [otp, setOtp] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [canResend, setCanResend] = useState(false);

  // Timer for resend functionality
  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [timeLeft]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (otp.length !== 6) {
      alert('Please enter a valid 6-digit code');
      return;
    }

    const result = await verifyEmail(email, otp);
    if (result.success) {
      navigate('/dashboard');
    }
  };

  const handleResendOTP = async () => {
    setIsResending(true);
    const result = await resendOTP(email);
    setIsResending(false);
    
    if (result.success) {
      setTimeLeft(60); // 60 seconds cooldown
      setCanResend(false);
    }
  };

  const handleOtpChange = (e) => {
    const value = e.target.value.replace(/\D/g, ''); // Only digits
    if (value.length <= 6) {
      setOtp(value);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSubmit(e);
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'dark' : ''}`}>
      <div className="max-w-md w-full space-y-8 p-8">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-primary-600 rounded-lg flex items-center justify-center">
            <Mail className="h-6 w-6 text-white" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
            Verify your email
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            We've sent a 6-digit verification code to
          </p>
          <p className="text-sm font-medium text-primary-600 dark:text-primary-400">
            {email}
          </p>
        </div>

        {/* Verification Form */}
        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* OTP Input */}
            <div>
              <label htmlFor="otp" className="label text-center">
                Enter verification code
              </label>
              <div className="flex justify-center space-x-2">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <input
                    key={index}
                    type="text"
                    maxLength="1"
                    className="w-12 h-12 text-center text-xl font-bold border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    value={otp[index] || ''}
                    onChange={(e) => {
                      const newOtp = otp.split('');
                      newOtp[index] = e.target.value;
                      setOtp(newOtp.join(''));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' && !otp[index] && index > 0) {
                        // Move to previous input on backspace
                        const prevInput = e.target.previousElementSibling;
                        if (prevInput) prevInput.focus();
                      }
                    }}
                    onFocus={(e) => e.target.select()}
                  />
                ))}
              </div>
            </div>

            {/* Hidden input for form submission */}
            <input
              type="text"
              value={otp}
              onChange={handleOtpChange}
              onKeyPress={handleKeyPress}
              className="sr-only"
              autoComplete="off"
            />

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full btn btn-primary flex items-center justify-center disabled:opacity-50"
            >
              {loading ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  Verify Email
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Resend Section */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Didn't receive the code?
            </p>
            
            {canResend ? (
              <button
                onClick={handleResendOTP}
                disabled={isResending}
                className="btn btn-secondary flex items-center justify-center mx-auto"
              >
                {isResending ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Resend Code
                  </>
                )}
              </button>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Resend available in {timeLeft} seconds
              </p>
            )}
          </div>
        </div>

        {/* Help Text */}
        <div className="text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Check your spam folder if you don't see the email. The code will expire in 10 minutes.
          </p>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
