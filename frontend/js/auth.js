const auth = {
    login: async (username, password) => {
        const res = await api.login({ username, password });
        if (res && res.access_token) {
            localStorage.setItem('token', res.access_token);
            localStorage.setItem('role', res.role);
            localStorage.setItem('user', JSON.stringify(res.user));
            app.init();
            return true;
        }
        alert('Login failed');
        return false;
    },
    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('user');
        window.location.reload();
    },
    isLoggedIn: () => !!localStorage.getItem('token'),
    getRole: () => localStorage.getItem('role')
};
