let token = localStorage.getItem('token') || null;

// Sprawdź czy użytkownik jest już zalogowany przy ładowaniu strony
window.addEventListener('DOMContentLoaded', () => {
    if (token) {
        document.getElementById("auth").style.display = "none";
        document.getElementById("todos").style.display = "block";
        loadTodos();
    }
});

function showMessage(msg) {
    const el = document.getElementById("auth-msg");
    el.textContent = msg;
    setTimeout(() => { el.textContent = ""; }, 3000);
}

// REJESTRACJA
function register() {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    fetch("http://localhost:5001/register", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({email, password})
    })
    .then(r => r.json())
    .then(data => showMessage(data.msg || JSON.stringify(data)))
    .catch(err => showMessage("Błąd rejestracji"));
}

// LOGOWANIE
function login() {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    fetch("http://localhost:5001/login", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({email, password})
    })
    .then(async r => {
        if (!r.ok) {
            const text = await r.text();
            throw new Error(text || "Błąd logowania");
        }
        return r.json();
    })
    .then(data => {
        token = data.token;
        localStorage.setItem('token', token); // Zapisz token w localStorage
        document.getElementById("auth").style.display = "none";
        document.getElementById("todos").style.display = "block";
        loadTodos();
    })
    .catch(err => showMessage(err.message));
}

// WYLOGUJ
function logout() {
    token = null;
    localStorage.removeItem('token'); // Usuń token z localStorage
    document.getElementById("auth").style.display = "block";
    document.getElementById("todos").style.display = "none";
    document.getElementById("todoList").innerHTML = "";
}

// WCZYTYWANIE ZADAŃ
function loadTodos() {
    fetch("http://localhost:5001/tasks", {
        headers: { "Authorization": "Bearer " + token }
    })
    .then(async r => {
        const data = await r.json();
        if (!r.ok) {
            console.error("Błąd odpowiedzi:", data);
            throw new Error(data.msg || "Błąd serwera");
        }
        return data;
    })
    .then(data => {
        const list = document.getElementById("todoList");
        list.innerHTML = "";
        
        if (!Array.isArray(data)) {
            console.error("Odpowiedź nie jest tablicą:", data);
            showMessage("Błąd: nieprawidłowa odpowiedź serwera");
            return;
        }
        
        data.forEach(t => {
            const li = document.createElement("li");
            li.textContent = t.content;
            li.className = t.state === "done" ? "completed" : "";
            li.onclick = () => completeTodo(t.id);

            const del = document.createElement("button");
            del.textContent = "Usuń";
            del.onclick = (e) => { e.stopPropagation(); deleteTodo(t.id); };

            li.appendChild(del);
            list.appendChild(li);
        });
    })
    .catch(err => {
        console.error("Błąd wczytywania:", err);
        // Jeśli token jest nieprawidłowy, wyloguj użytkownika
        if (err.message.includes("401") || err.message.includes("Unauthorized")) {
            logout();
            showMessage("Sesja wygasła, zaloguj się ponownie");
        } else {
            showMessage("Błąd wczytywania zadań: " + err.message);
        }
    });
}

// DODAWANIE ZADANIA
function addTodo() {
    const content = document.getElementById("newTodo").value;
    if (!content) return;
    
    console.log("Wysyłam zadanie:", content); // Debug
    
    fetch("http://localhost:5001/tasks", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token
        },
        body: JSON.stringify({ content: content })
    })
    .then(async r => {
        const data = await r.json();
        if (!r.ok) {
            console.error("Odpowiedź serwera:", data);
            throw new Error(data.msg || "Błąd dodawania");
        }
        return data;
    })
    .then(() => {
        document.getElementById("newTodo").value = "";
        loadTodos();
    })
    .catch(err => {
        console.error("Błąd:", err);
        showMessage("Błąd dodawania zadania: " + err.message);
    });
}

// OZNACZACZ ZADANIE JAKO UKOŃCZONE
function completeTodo(id) {
    fetch(`http://localhost:5001/tasks/${id}/complete`, {
        method: "PUT",
        headers: { "Authorization": "Bearer " + token }
    }).then(loadTodos)
      .catch(err => showMessage("Błąd oznaczania zadania"));
}

// USUWANIE ZADANIA
function deleteTodo(id) {
    fetch(`http://localhost:5001/tasks/${id}`, {
        method: "DELETE",
        headers: { "Authorization": "Bearer " + token }
    }).then(loadTodos)
      .catch(err => showMessage("Błąd usuwania zadania"));
}