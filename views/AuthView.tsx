
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle, Eye, EyeOff, GraduationCap, Hash, KeyRound, Lock, Mail, UserRound, UsersRound } from 'lucide-react';
import { supabase } from '../services/supabaseClient';

const AUTH_EMAIL_REDIRECT_URL = 'https://ouiouiai.com/';
type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

const initialMode = (): AuthMode => {
  const query = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(query).get('mode') === 'reset' ? 'reset' : 'login';
};

const AuthView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setError('');
    setSuccessMsg('');
    setCanResendConfirmation(false);
  };

  useEffect(() => {
    if (loginSuccess) {
      const t = setTimeout(() => navigate('/'), 1500);
      return () => clearTimeout(t);
    }
  }, [loginSuccess, navigate]);

  useEffect(() => {
    if (new URLSearchParams(location.search).get('mode') === 'reset') {
      setMode('reset');
      setError('');
      setSuccessMsg('');
    }
  }, [location.search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setCanResendConfirmation(false);
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: AUTH_EMAIL_REDIRECT_URL,
        });
        if (error) throw error;
        setSuccessMsg('如果该邮箱已注册，密码重置邮件将很快发送。请使用最新邮件中的链接。');
        return;
      }

      if (mode === 'reset') {
        if (password.length < 6) {
          setError('新密码至少需要6位');
          return;
        }
        if (password !== confirmPassword) {
          setError('两次输入的密码不一致');
          return;
        }
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          setError('重置链接已失效，请返回登录页重新发送邮件');
          return;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut();
        window.history.replaceState(null, '', `${window.location.pathname}#/auth`);
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        setSuccessMsg('密码已更新，请使用新密码登录。');
        return;
      }

      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: AUTH_EMAIL_REDIRECT_URL,
            data: {
              display_name: displayName.trim(),
              pending_student_number: studentNumber.trim() || null,
              pending_invite_code: inviteCode.trim().toUpperCase() || null,
            },
          },
        });
        if (error) throw error;
        setCanResendConfirmation(true);
        setSuccessMsg('注册成功！请查收验证邮件，点击链接后将返回 OuiOui AI。');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setLoginSuccess(true);
      }
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.includes('Invalid login credentials')) setError('邮箱或密码错误，请重试');
      else if (msg.includes('Email not confirmed')) {
        setCanResendConfirmation(true);
        setError('邮箱尚未验证，请查收验证邮件；若原链接打不开，可重新发送');
      }
      else if (msg.includes('User already registered')) setError('该邮箱已注册，请直接登录');
      else if (msg.includes('Password should be')) setError('密码至少需要6位');
      else if (msg.toLowerCase().includes('rate limit')) setError('发送过于频繁，请稍后再试');
      else if (mode === 'reset') setError('密码更新失败，重置链接可能已经失效');
      else if (mode === 'forgot') setError('重置邮件发送失败，请稍后再试');
      else setError(msg || '操作失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      setError('请先填写注册邮箱');
      return;
    }

    setError('');
    setSuccessMsg('');
    setResendLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: AUTH_EMAIL_REDIRECT_URL },
      });
      if (error) throw error;
      setSuccessMsg('新的验证邮件已发送，请使用最新邮件中的链接。');
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('rate limit')) setError('发送过于频繁，请稍后再试');
      else setError(msg || '验证邮件发送失败，请稍后重试');
    } finally {
      setResendLoading(false);
    }
  };

  if (loginSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h2 className="text-xl font-black text-gray-800">登录成功！</h2>
          <p className="text-gray-400 text-sm">正在跳转...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center shadow-xl shadow-primary/20 mb-4">
            <GraduationCap className="text-white w-9 h-9" />
          </div>
          <h1 className="text-2xl font-black text-gray-800">OuiOui AI</h1>
          <p className="text-gray-400 text-sm mt-1">法语智能学习平台</p>
        </div>

        {mode === 'forgot' || mode === 'reset' ? (
          <div className="mb-7">
            <button type="button" onClick={() => switchMode('login')} className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-gray-500 hover:text-primary">
              <ArrowLeft className="h-4 w-4" />返回登录
            </button>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><KeyRound className="h-5 w-5" /></div>
              <div>
                <h2 className="text-lg font-black text-gray-800">{mode === 'forgot' ? '找回密码' : '设置新密码'}</h2>
                <p className="mt-0.5 text-xs text-gray-400">{mode === 'forgot' ? '重置链接将发送至注册邮箱' : '请输入新的登录密码'}</p>
              </div>
            </div>
          </div>
        ) : <div className="flex bg-gray-100 rounded-2xl p-1 mb-8">
          {(['login', 'register'] as const).map(m => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all ${
                mode === m ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-400'
              }`}
            >
              {m === 'login' ? '登录' : '注册'}
            </button>
          ))}
        </div>}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div className="relative">
                <UserRound className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-300" />
                <input
                  type="text"
                  placeholder="姓名或常用称呼"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  required
                  maxLength={60}
                  className="w-full rounded-2xl border border-gray-100 bg-white py-4 pl-12 pr-4 font-medium text-gray-800 outline-none transition-all placeholder:text-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>
              <div className="relative">
                <Hash className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-300" />
                <input
                  type="text"
                  placeholder="学号（选填）"
                  value={studentNumber}
                  onChange={e => setStudentNumber(e.target.value)}
                  maxLength={40}
                  className="w-full rounded-2xl border border-gray-100 bg-white py-4 pl-12 pr-4 font-medium text-gray-800 outline-none transition-all placeholder:text-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>
              <div className="relative">
                <UsersRound className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-300" />
                <input
                  type="text"
                  placeholder="班级邀请码（选填）"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value.toUpperCase())}
                  maxLength={20}
                  autoCapitalize="characters"
                  className="w-full rounded-2xl border border-gray-100 bg-white py-4 pl-12 pr-4 font-medium uppercase text-gray-800 outline-none transition-all placeholder:normal-case placeholder:text-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>
            </>
          )}
          {mode !== 'reset' && <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-300" />
            <input
              type="email"
              placeholder="邮箱地址"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl text-gray-800 font-medium placeholder-gray-300 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
            />
          </div>}

          {mode !== 'forgot' && <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-300" />
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder={mode === 'register' ? '设置密码（至少6位）' : mode === 'reset' ? '新密码（至少6位）' : '密码'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="w-full pl-12 pr-12 py-4 bg-white border border-gray-100 rounded-2xl text-gray-800 font-medium placeholder-gray-300 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPwd(!showPwd)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500"
            >
              {showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>}

          {mode === 'reset' && <div className="relative">
            <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-300" />
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder="再次输入新密码"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              className="w-full rounded-2xl border border-gray-100 bg-white py-4 pl-12 pr-4 font-medium text-gray-800 outline-none transition-all placeholder:text-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </div>}

          {mode === 'login' && <div className="flex justify-end">
            <button type="button" onClick={() => switchMode('forgot')} className="min-h-9 text-sm font-bold text-primary hover:underline">忘记密码？</button>
          </div>}

          {/* Error / Success */}
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-100 px-4 py-3 rounded-xl">
              <span className="text-red-500 text-lg leading-none">✕</span>
              <p className="text-red-500 text-sm font-medium">{error}</p>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-100 px-4 py-3 rounded-xl">
              <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
              <p className="text-green-600 text-sm font-medium">{successMsg}</p>
            </div>
          )}

          {canResendConfirmation && (
            <button
              type="button"
              onClick={handleResendConfirmation}
              disabled={resendLoading}
              className="w-full rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-60"
            >
              {resendLoading ? '正在发送...' : '重新发送验证邮件'}
            </button>
          )}

          {mode === 'register' && inviteCode.trim() && <p className="text-xs leading-5 text-gray-500">加入班级后，任课教师可查看你的查词、练习及听力学习记录。</p>}
          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-white py-4 rounded-2xl font-black text-base shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                {mode === 'login' ? '登录' : mode === 'register' ? '创建账号' : mode === 'forgot' ? '发送重置邮件' : '更新密码'}
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        {mode !== 'reset' && <p className="text-center mt-6 text-gray-400 text-sm">
          不登录也可以{' '}
          <a href="#/" className="text-primary font-bold hover:underline">
            直接使用
          </a>
          （数据仅存本地）
        </p>}
      </div>
    </div>
  );
};

export default AuthView;
