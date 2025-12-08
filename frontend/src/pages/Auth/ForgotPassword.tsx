import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import './Auth.less';

const ForgotPassword = () => {
  const { forgotPassword, isLoading, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();

    console.log('ForgotPassword: handleSubmit called with email:', email);
    console.log('ForgotPassword: isLoading:', isLoading);

    try {
      console.log('ForgotPassword: calling forgotPassword...');
      await forgotPassword(email);
      console.log('ForgotPassword: forgotPassword succeeded');
      setSuccess(true);
    } catch (error) {
      console.error('ForgotPassword: forgotPassword failed:', error);
      // Error handled in hook
    }
  };

  if (success) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <h1 className="auth-title">Check Your Email</h1>
          <p className="auth-subtitle">
            We've sent a password reset link to {email}
          </p>
          <div className="auth-footer">
            <p>
              <Link to="/login">Back to Login</Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <h1 className="auth-title">Forgot Password</h1>
        <p className="auth-subtitle">Enter your email to reset your password</p>

        {error && (
          <div className="auth-error">
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              disabled={isLoading}
            />
          </div>

          <button
            type="submit"
            className="auth-submit-button"
            disabled={isLoading}
          >
            {isLoading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Remember your password?{' '}
            <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;