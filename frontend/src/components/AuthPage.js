import React from 'react';
import { Logo, NestPicture } from './Brand';

// Frame for the pages shown before the app itself
const AuthPage = ({ title, children }) => (
    <div className="auth">
        <div className="auth-panel">
            <span className="brand"><Logo />TaskNest</span>
            <NestPicture />
            <p>A home for your team's work.</p>
        </div>
        <main className="auth-form">
            <div>
                <span className="brand"><Logo />TaskNest</span>
                <h1 className="page-title">{title}</h1>
                {children}
            </div>
        </main>
    </div>
);

export default AuthPage;
