-- =========================================================
-- VENDASCORPORATIVA
-- MIGRAÇÃO 002 - HISTÓRICO DE TRANSFERÊNCIAS
-- =========================================================

-- =========================================================
-- 1. TABELA DE HISTÓRICO DE ATRIBUIÇÕES
-- Registra quem transferiu, quem era o responsável anterior
-- e quem passou a ser o novo responsável.
-- =========================================================

CREATE TABLE public.opportunity_assignment_history (
    -- Identificador único do registro
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Oportunidade que sofreu a transferência
    opportunity_id UUID NOT NULL
        REFERENCES public.opportunities(id),

    -- Funcionário que era responsável anteriormente
    previous_assigned_to UUID
        REFERENCES public.profiles(id),

    -- Funcionário que recebeu a oportunidade
    new_assigned_to UUID NOT NULL
        REFERENCES public.profiles(id),

    -- Administrador que realizou a transferência
    transferred_by UUID NOT NULL
        REFERENCES public.profiles(id),

    -- Data e hora da transferência
    transferred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Motivo informado pelo administrador
    reason TEXT
);

-- Índice para consultar o histórico de uma oportunidade
CREATE INDEX idx_assignment_history_opportunity
    ON public.opportunity_assignment_history(opportunity_id);

-- Índice para consultar transferências por data
CREATE INDEX idx_assignment_history_date
    ON public.opportunity_assignment_history(transferred_at);

-- Ativa a segurança por linha
ALTER TABLE public.opportunity_assignment_history
    ENABLE ROW LEVEL SECURITY;


-- =========================================================
-- 2. COMENTÁRIO DA TABELA
-- =========================================================

COMMENT ON TABLE public.opportunity_assignment_history IS
'Registra o histórico de responsáveis e transferências das oportunidades de venda.';

-- =========================================================
-- 3. FUNÇÃO ADMINISTRATIVA PARA TRANSFERIR OPORTUNIDADES
-- Permite atribuir ou transferir uma oportunidade para
-- outro vendedor, preservando o histórico do atendimento.
-- =========================================================

CREATE OR REPLACE FUNCTION public.transfer_opportunity(
    p_opportunity_id UUID,
    p_new_assigned_to UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS TABLE (
    success BOOLEAN,
    message TEXT,
    opportunity_id UUID,
    previous_assigned_to UUID,
    new_assigned_to UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    -- Administrador que está realizando a operação
    v_admin_id UUID;

    -- Dados atuais da oportunidade
    v_opportunity public.opportunities%ROWTYPE;
BEGIN
    -- Identifica o usuário autenticado
    v_admin_id := auth.uid();

    -- Verifica se existe um usuário autenticado
    IF v_admin_id IS NULL THEN
        RETURN QUERY SELECT
            FALSE,
            'Usuário não autenticado.',
            p_opportunity_id,
            NULL::UUID,
            NULL::UUID;
        RETURN;
    END IF;

    -- Somente administradores ativos podem transferir
    IF NOT public.is_admin() THEN
        RETURN QUERY SELECT
            FALSE,
            'Somente administradores ativos podem transferir oportunidades.',
            p_opportunity_id,
            NULL::UUID,
            NULL::UUID;
        RETURN;
    END IF;

    -- Verifica se o novo responsável é um vendedor ativo
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = p_new_assigned_to
          AND p.role = 'seller'
          AND p.active = TRUE
    ) THEN
        RETURN QUERY SELECT
            FALSE,
            'O novo responsável não é um vendedor ativo.',
            p_opportunity_id,
            NULL::UUID,
            NULL::UUID;
        RETURN;
    END IF;

    -- Bloqueia a oportunidade durante a transferência
    -- para evitar alterações simultâneas conflitantes.
    SELECT *
    INTO v_opportunity
    FROM public.opportunities AS o
    WHERE o.id = p_opportunity_id
    FOR UPDATE;

    -- Verifica se a oportunidade existe
    IF NOT FOUND THEN
        RETURN QUERY SELECT
            FALSE,
            'Oportunidade não encontrada.',
            p_opportunity_id,
            NULL::UUID,
            NULL::UUID;
        RETURN;
    END IF;

    -- Não permite transferir oportunidades encerradas
    IF v_opportunity.status NOT IN ('new', 'in_progress') THEN
        RETURN QUERY SELECT
            FALSE,
            'Oportunidades encerradas não podem ser transferidas.',
            p_opportunity_id,
            v_opportunity.assigned_to,
            v_opportunity.assigned_to;
        RETURN;
    END IF;

    -- Evita registrar uma transferência para o mesmo vendedor
    IF v_opportunity.assigned_to = p_new_assigned_to THEN
        RETURN QUERY SELECT
            FALSE,
            'Este vendedor já é o responsável pela oportunidade.',
            p_opportunity_id,
            v_opportunity.assigned_to,
            v_opportunity.assigned_to;
        RETURN;
    END IF;

    -- Registra a transferência no histórico
    INSERT INTO public.opportunity_assignment_history (
        opportunity_id,
        previous_assigned_to,
        new_assigned_to,
        transferred_by,
        reason
    )
    VALUES (
        p_opportunity_id,
        v_opportunity.assigned_to,
        p_new_assigned_to,
        v_admin_id,
        NULLIF(BTRIM(p_reason), '')
    );

    -- Atualiza o responsável pela oportunidade
    UPDATE public.opportunities AS o
    SET
        assigned_to = p_new_assigned_to,
        status = 'in_progress',
        assigned_at = NOW()
    WHERE o.id = p_opportunity_id;

    -- Retorna o resultado da transferência
    RETURN QUERY SELECT
        TRUE,
        'Oportunidade transferida com sucesso.',
        p_opportunity_id,
        v_opportunity.assigned_to,
        p_new_assigned_to;
END;
$$;


-- =========================================================
-- 4. PERMISSÕES DA FUNÇÃO
-- Somente usuários autenticados podem chamar a função.
-- A própria função valida se o usuário é administrador.
-- =========================================================

REVOKE ALL ON FUNCTION public.transfer_opportunity(UUID, UUID, TEXT)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.transfer_opportunity(UUID, UUID, TEXT)
FROM anon;

GRANT EXECUTE ON FUNCTION public.transfer_opportunity(UUID, UUID, TEXT)
TO authenticated;


-- =========================================================
-- 5. DOCUMENTAÇÃO DA FUNÇÃO
-- =========================================================

COMMENT ON FUNCTION public.transfer_opportunity(UUID, UUID, TEXT) IS
'Permite que um administrador ativo atribua ou transfira uma oportunidade para um vendedor ativo, registrando o histórico da operação.';

-- =========================================================
-- 6. POLÍTICA DE ACESSO AO HISTÓRICO DE TRANSFERÊNCIAS
-- Somente administradores ativos podem consultar o histórico.
-- =========================================================

CREATE POLICY "Administradores visualizam historico de transferencias"
ON public.opportunity_assignment_history
FOR SELECT
TO authenticated
USING ((SELECT public.is_admin()));