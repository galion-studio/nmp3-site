# x86-64 SysV. Floats in xmm, the pointer in rdi.
#   sim_spin(x, y, z, w, alpha, beta, out)
#       XZ by alpha, then YW by beta. out is four doubles.
#   sim_divide(x, y, w, dist, out)
#       k = dist / (dist - w). out is two doubles.

.section .text
.globl sim_spin
.globl sim_divide
.type sim_spin, @function
.type sim_divide, @function

sim_spin:
    push %rbx
    sub $64, %rsp
    mov %rdi, %rbx
    movsd %xmm0, (%rsp)
    movsd %xmm1, 8(%rsp)
    movsd %xmm2, 16(%rsp)
    movsd %xmm3, 24(%rsp)
    movsd %xmm5, 32(%rsp)
    movsd %xmm4, 40(%rsp)
    movsd 40(%rsp), %xmm0
    call cos@PLT
    movsd %xmm0, 48(%rsp)
    movsd 40(%rsp), %xmm0
    call sin@PLT
    movsd %xmm0, 56(%rsp)
    movsd (%rsp), %xmm0
    mulsd 48(%rsp), %xmm0
    movsd 16(%rsp), %xmm1
    mulsd 56(%rsp), %xmm1
    subsd %xmm1, %xmm0
    movsd (%rsp), %xmm2
    mulsd 56(%rsp), %xmm2
    movsd 16(%rsp), %xmm3
    mulsd 48(%rsp), %xmm3
    addsd %xmm3, %xmm2
    movsd %xmm0, (%rbx)
    movsd %xmm2, 16(%rbx)
    movsd 32(%rsp), %xmm0
    call cos@PLT
    movsd %xmm0, 48(%rsp)
    movsd 32(%rsp), %xmm0
    call sin@PLT
    movsd %xmm0, 56(%rsp)
    movsd 8(%rsp), %xmm0
    mulsd 48(%rsp), %xmm0
    movsd 24(%rsp), %xmm1
    mulsd 56(%rsp), %xmm1
    subsd %xmm1, %xmm0
    movsd 8(%rsp), %xmm2
    mulsd 56(%rsp), %xmm2
    movsd 24(%rsp), %xmm3
    mulsd 48(%rsp), %xmm3
    addsd %xmm3, %xmm2
    movsd %xmm0, 8(%rbx)
    movsd %xmm2, 24(%rbx)
    add $64, %rsp
    pop %rbx
    ret

sim_divide:
    movsd %xmm3, %xmm4
    subsd %xmm2, %xmm4
    movsd %xmm3, %xmm5
    divsd %xmm4, %xmm5
    mulsd %xmm5, %xmm0
    mulsd %xmm5, %xmm1
    movsd %xmm0, (%rdi)
    movsd %xmm1, 8(%rdi)
    ret
