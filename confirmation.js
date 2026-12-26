
import { createClient } from
        "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";


// Substitua pelos dados públicos do seu projeto.
const SUPABASE_URL =
    "https://blesqsmmoobjddifzbbg.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_asco0dupBRatVT0AJrSBlg_MoHfq8P3";

// Cria uma instância do cliente Supabase.
const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
        auth: {

            // A página não precisa manter uma sessão autenticada no armazenamento do navegador.
            persistSession: false,

            // Não precisamos renovar tokens automaticamente.
            autoRefreshToken: false,

            // A confirmação será realizada explicitamente.
            detectSessionInUrl: false
        }
    }
);

// Recupera os elementos que serão atualizados dinamicamente durante a confirmação.

const statusContainer = document.getElementById(
    "confirmation-status"
);

const statusIcon = document.getElementById(
    "status-icon"
);

const statusTitle = document.getElementById(
    "status-title"
);

const statusMessage = document.getElementById(
    "status-message"
);

const confirmButton = document.getElementById(
    "confirm-button"
);

const returnMessage = document.getElementById(
    "return-message"
);

// Centraliza os possíveis estados da confirmação.

const ConfirmationState = Object.freeze({

    INITIAL: "initial",

    LOADING: "loading",

    SUCCESS: "success",

    ERROR: "error"
});

// Armazena temporariamente o token recebido. Não será utilizado localStorage ou sessionStorage.

let tokenHash = null;

// Impede solicitações simultâneas.
let isProcessing = false;

/**
 * Atualiza os componentes visuais de acordo om o estado atual da confirmação.
 */
function renderState(state, customMessage = null) {

    // Remove as classes referentes ao estado anterior.
    statusContainer.classList.remove(
        "is-loading",
        "is-success",
        "is-error"
    );

    // Oculta inicialmente a mensagem de retorno.
    returnMessage.hidden = true;

    // Oculta e desabilita o botão por padrão.
    confirmButton.hidden = true;
    confirmButton.disabled = true;

    switch (state) {

        case ConfirmationState.INITIAL:

            statusIcon.textContent = "✉";

            statusTitle.textContent =
                "Confirme seu e-mail";

            statusMessage.textContent =
                "Confirme seu endereço de e-mail para " +
                "concluir a verificação da sua conta " +
                "no PlantGuard AI.";

            confirmButton.textContent =
                "Confirmar meu e-mail";

            confirmButton.hidden = false;

            confirmButton.disabled = false;

            break;


        case ConfirmationState.LOADING:

            statusContainer.classList.add(
                "is-loading"
            );

            statusTitle.textContent =
                "Validando seu e-mail...";

            statusMessage.textContent =
                "Aguarde enquanto verificamos " +
                "sua solicitação.";

            confirmButton.textContent =
                "Confirmando...";

            confirmButton.hidden = false;

            confirmButton.disabled = true;

            break;


        case ConfirmationState.SUCCESS:

            statusContainer.classList.add(
                "is-success"
            );

            statusIcon.textContent = "✓";

            statusTitle.textContent =
                "E-mail confirmado!";

            statusMessage.textContent =
                "Seu endereço de e-mail foi " +
                "verificado com sucesso.";

            returnMessage.hidden = false;

            break;


        case ConfirmationState.ERROR:

            statusContainer.classList.add(
                "is-error"
            );

            statusIcon.textContent = "!";

            statusTitle.textContent =
                "Falha na confirmação";

            statusMessage.textContent =
                customMessage ??
                "Não foi possível confirmar seu e-mail. " +
                "O link pode estar inválido ou expirado.";

            break;
    }
}


/**
 * Recupera os parâmetros enviados pelo template de confirmação do Supabase.
 */
function readConfirmationParameters() {

    const url = new URL(window.location.href);

    const receivedToken = url.searchParams.get(
        "token_hash"
    );

    const confirmationType = url.searchParams.get(
        "type"
    );

    // Remove os parâmetros sensíveis do endereço apresentado no navegador.
    window.history.replaceState(
        null,
        "",
        url.pathname
    );

    // Verifica a existência do token.
    if (!receivedToken || !receivedToken.trim()) {

        return null;
    }

    // Aceita exclusivamente a operação de confirmação de e-mail.
    if (confirmationType !== "email") {

        return null;
    }

    return receivedToken;
}

/**
 * Envia o token ao Supabase para validar a confirmação do endereço de e-mail.
 */
async function confirmEmail() {

    // Impede operações duplicadas.
    if (isProcessing || !tokenHash) {

        return;
    }

    isProcessing = true;

    renderState(ConfirmationState.LOADING);

    try {

        // Solicita a verificação do token ao Supabase.
        const { data, error } =
            await supabase.auth.verifyOtp({

                token_hash: tokenHash,

                type: "email"
            });

        // Verifica se o Supabase retornou um erro.
        if (error) {

            renderState(
                ConfirmationState.ERROR,
                "Não foi possível confirmar seu e-mail. " +
                "O link pode estar inválido, expirado " +
                "ou já ter sido utilizado. Caso já tenha " +
                "confirmado sua conta, tente entrar no aplicativo."
            );

            return;
        }

        // Verifica se a resposta contém um usuário com o endereço de e-mail confirmado.
        if (!data?.user?.email_confirmed_at) {

            renderState(
                ConfirmationState.ERROR,
                "Não foi possível verificar o resultado " +
                "da confirmação. Retorne ao aplicativo " +
                "e verifique se consegue realizar o login."
            );

            return;
        }

        // Apresenta o sucesso somente após receber uma confirmação válida do Supabase.
        renderState(ConfirmationState.SUCCESS);

    } catch {

        // Trata falhas inesperadas sem expor informações internas ou tokens.
        renderState(
            ConfirmationState.ERROR,
            "Não foi possível concluir a verificação. " +
            "Verifique sua conexão com a internet " +
            "e abra novamente o link recebido por e-mail."
        );

    } finally {

        // Descarta a referência local ao token após finalizar a tentativa.
        tokenHash = null;

        isProcessing = false;
    }
}


/**
 * Prepara a página e verifica se existe uma solicitação válida de confirmação.
 */
function initializePage() {

    tokenHash = readConfirmationParameters();

    // Impede a apresentação de sucesso quando alguém acessa diretamente a página.
    if (!tokenHash) {

        renderState(
            ConfirmationState.ERROR,
            "Nenhum link de confirmação válido foi encontrado. " +
            "Acesse o link enviado ao seu endereço de e-mail."
        );

        return;
    }

    // Apresenta a interface inicial.
    renderState(ConfirmationState.INITIAL);

    // Registra o evento de clique do usuário.
    confirmButton.addEventListener(
        "click",
        confirmEmail
    );
}

initializePage();
