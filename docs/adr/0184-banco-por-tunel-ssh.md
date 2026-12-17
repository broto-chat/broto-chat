# 0184. Banco por túnel SSH aberto só durante a consulta

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0104 (banco Postgres só leitura), 0098 (cofre preso ao site)

## Contexto

O `banco_consultar` (0104) só alcança um banco que a rede do servidor já vê. O banco de produção de
um time costuma estar numa rede privada, atrás de um bastion. As saídas eram ruins: um túnel
permanente na VPS, aberto mesmo quando ninguém consulta, ou pôr o servidor dentro da rede do banco.

## Decisão

1. **O endereço diz qual túnel usar.** `postgres://...?ssh=NOME` aponta para outro item do cofre,
   que o agente também precisa ter liberado. O parâmetro sai do endereço antes de conectar.
2. **O item do túnel** tem `ssh://usuario@bastion:porta`, a linha `hostkey:` com a chave pública do
   bastion e a chave privada, sem senha. O leitor aceita o texto com ou sem quebras de linha (o campo
   de senha do cofre tira as quebras) e refaz as linhas da chave. Usuário e host começam por letra ou
   número, para nada virar opção do `ssh`.
3. **O túnel abre por consulta.** O servidor grava a chave e o `known_hosts` numa pasta temporária
   (0600), roda `ssh -N -L 127.0.0.1:<porta livre>:<host do banco>:<porta>` com
   `StrictHostKeyChecking=yes`, `BatchMode=yes` e `-F /dev/null`, espera a porta aceitar conexão
   (até 15 s), roda a consulta por ela e, no fim, mata o processo e apaga a pasta. As travas do 0104
   valem iguais.
4. **O erro diz o motivo do ssh** (as duas últimas linhas, até 300 caracteres), nunca a chave.
5. A imagem Docker passa a ter o `openssh-client`.

## Consequências

- Um time consulta o banco privado sem túnel aberto entre as consultas e sem o servidor na rede do banco.
- Cada consulta paga a abertura do túnel (perto de um segundo).
- A barreira de verdade continua sendo do lado de lá: a chave no bastion deve só encaminhar a porta
  do banco (`permitopen=`, sem shell), e o usuário do banco só lê.
