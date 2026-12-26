# x86-64 SysV. The preview calls these. Rust owns the lattice and the pixels.
# C++ measure.cc reads this chain beside the Rust tests.
#   sim_plane(q, r, xy)              xy[0]=√3(q+r/2)  xy[1]=1.5 r
#   sim_unplane(x, y, qrs)           r=y/1.5  q=x/√3−r/2  s=−q−r
#   sim_hex(x, y) -> xmm0            scale of the pointy hexagon, 1 on circumradius 1
#   sim_fold(z, h, phi, out)         *out = z cos φ − h·2.4 sin φ
#   sim_project(x, y, z, yaw, dist, out)   out = (x', y', depth)
#   sim_lift(u, h, phi, out)         out[0]=u·2.4  out[1]=fold(out[0], h, phi)
#   sim_sep(u, n) -> xmm0            u*(3*n+2)    sheet separation, not the 2.4 lift
#   sim_join(q, r, u, n, out)        out[0..2]=plane(q,r)  out[2]=x+sep(u,n)  out[3]=y
#   sim_chain(q, r, out)             out[0..2]=plane(q,r)  out[2..5]=u −1, 0, 1. A chain, not a stack.
#   sim_bond(q, r, out)              out[0..12]=six neighbor planes. Six links, not a sheet.

.section .rodata
.balign 8
sq3:     .double 1.7320508075688772935
half:    .double 0.5
onehalf: .double 1.5
twofour: .double 2.4
lx0:     .double 0.35
ly0:     .double 0.2
lz0:     .double 1.0
zero:    .double 0.0
one:     .double 1.0
negone:  .double -1.0
three:   .double 3.0
two:     .double 2.0
.balign 16
absmask: .quad 0x7fffffffffffffff, 0x7fffffffffffffff

.section .text
.globl sim_plane
.globl sim_unplane
.globl sim_hex
.globl sim_fold
.globl sim_project
.globl sim_lambert
.globl sim_lift
.globl sim_sep
.globl sim_join
.globl sim_chain
.globl sim_bond
.type sim_plane, @function
.type sim_unplane, @function
.type sim_hex, @function
.type sim_fold, @function
.type sim_project, @function
.type sim_lambert, @function
.type sim_lift, @function
.type sim_sep, @function
.type sim_join, @function
.type sim_chain, @function
.type sim_bond, @function

sim_plane:
    movsd %xmm1, %xmm2
    mulsd half(%rip), %xmm2
    addsd %xmm0, %xmm2
    mulsd sq3(%rip), %xmm2
    movsd %xmm2, (%rdi)
    movsd %xmm1, %xmm2
    mulsd onehalf(%rip), %xmm2
    movsd %xmm2, 8(%rdi)
    ret

sim_unplane:
    movsd %xmm1, %xmm2
    divsd onehalf(%rip), %xmm2
    movsd %xmm0, %xmm3
    divsd sq3(%rip), %xmm3
    movsd %xmm2, %xmm4
    mulsd half(%rip), %xmm4
    subsd %xmm4, %xmm3
    xorpd %xmm5, %xmm5
    subsd %xmm3, %xmm5
    subsd %xmm2, %xmm5
    movsd %xmm3, (%rdi)
    movsd %xmm2, 8(%rdi)
    movsd %xmm5, 16(%rdi)
    ret

sim_hex:
    movsd %xmm0, %xmm2
    andpd absmask(%rip), %xmm2
    movsd sq3(%rip), %xmm3
    mulsd half(%rip), %xmm3
    movsd %xmm0, %xmm4
    mulsd half(%rip), %xmm4
    movsd %xmm3, %xmm5
    mulsd %xmm1, %xmm5
    movsd %xmm4, %xmm6
    subsd %xmm5, %xmm6
    addsd %xmm5, %xmm4
    andpd absmask(%rip), %xmm6
    andpd absmask(%rip), %xmm4
    maxsd %xmm6, %xmm2
    maxsd %xmm4, %xmm2
    divsd %xmm3, %xmm2
    movsd %xmm2, %xmm0
    ret

sim_fold:
    push %rbx
    sub $32, %rsp
    mov %rdi, %rbx
    movsd %xmm0, (%rsp)
    movsd %xmm1, 8(%rsp)
    movsd %xmm2, 16(%rsp)
    movsd 16(%rsp), %xmm0
    call cos@PLT
    movsd %xmm0, 24(%rsp)
    movsd 16(%rsp), %xmm0
    call sin@PLT
    mulsd twofour(%rip), %xmm0
    mulsd 8(%rsp), %xmm0
    movsd (%rsp), %xmm1
    mulsd 24(%rsp), %xmm1
    subsd %xmm0, %xmm1
    movsd %xmm1, (%rbx)
    add $32, %rsp
    pop %rbx
    ret

sim_project:
    push %rbx
    sub $48, %rsp
    mov %rdi, %rbx
    movsd %xmm0, (%rsp)
    movsd %xmm1, 8(%rsp)
    movsd %xmm2, 16(%rsp)
    movsd %xmm3, 24(%rsp)
    movsd %xmm4, 32(%rsp)
    movsd 24(%rsp), %xmm0
    call cos@PLT
    movsd %xmm0, 40(%rsp)
    movsd 24(%rsp), %xmm0
    call sin@PLT
    movsd (%rsp), %xmm1
    movsd 16(%rsp), %xmm2
    movsd 40(%rsp), %xmm3
    movsd %xmm1, %xmm4
    mulsd %xmm3, %xmm4
    movsd %xmm2, %xmm5
    mulsd %xmm0, %xmm5
    addsd %xmm5, %xmm4
    movsd %xmm1, %xmm5
    mulsd %xmm0, %xmm5
    movsd %xmm2, %xmm0
    mulsd %xmm3, %xmm0
    subsd %xmm5, %xmm0
    movsd 32(%rsp), %xmm1
    movsd %xmm1, %xmm2
    addsd %xmm0, %xmm2
    divsd %xmm2, %xmm1
    mulsd %xmm1, %xmm4
    movsd 8(%rsp), %xmm2
    mulsd %xmm1, %xmm2
    movsd %xmm4, (%rbx)
    movsd %xmm2, 8(%rbx)
    movsd %xmm0, 16(%rbx)
    add $48, %rsp
    pop %rbx
    ret

sim_lambert:
    movsd %xmm0, %xmm3
    mulsd %xmm0, %xmm3
    movsd %xmm1, %xmm4
    mulsd %xmm1, %xmm4
    addsd %xmm4, %xmm3
    movsd %xmm2, %xmm4
    mulsd %xmm2, %xmm4
    addsd %xmm4, %xmm3
    sqrtsd %xmm3, %xmm3
    ucomisd zero(%rip), %xmm3
    je .dark
    divsd %xmm3, %xmm0
    divsd %xmm3, %xmm1
    divsd %xmm3, %xmm2
    movsd lx0(%rip), %xmm3
    mulsd %xmm3, %xmm3
    movsd ly0(%rip), %xmm4
    mulsd %xmm4, %xmm4
    addsd %xmm4, %xmm3
    movsd lz0(%rip), %xmm4
    mulsd %xmm4, %xmm4
    addsd %xmm4, %xmm3
    sqrtsd %xmm3, %xmm3
    movsd lx0(%rip), %xmm4
    divsd %xmm3, %xmm4
    mulsd %xmm4, %xmm0
    movsd ly0(%rip), %xmm4
    divsd %xmm3, %xmm4
    mulsd %xmm1, %xmm4
    addsd %xmm4, %xmm0
    movsd lz0(%rip), %xmm4
    divsd %xmm3, %xmm4
    mulsd %xmm2, %xmm4
    addsd %xmm4, %xmm0
    xorpd %xmm1, %xmm1
    maxsd %xmm1, %xmm0
    movsd %xmm0, (%rdi)
    ret
.dark:
    movsd zero(%rip), %xmm0
    movsd %xmm0, (%rdi)
    ret

sim_lift:
    push %rbx
    sub $8, %rsp
    mov %rdi, %rbx
    mulsd twofour(%rip), %xmm0
    movsd %xmm0, (%rbx)
    lea 8(%rbx), %rdi
    call sim_fold
    add $8, %rsp
    pop %rbx
    ret

sim_sep:
    movsd three(%rip), %xmm2
    mulsd %xmm1, %xmm2
    addsd two(%rip), %xmm2
    mulsd %xmm2, %xmm0
    ret

sim_join:
    push %rbx
    sub $32, %rsp
    mov %rdi, %rbx
    movsd %xmm0, (%rsp)
    movsd %xmm1, 8(%rsp)
    movsd %xmm2, 16(%rsp)
    movsd %xmm3, 24(%rsp)
    movsd (%rsp), %xmm0
    movsd 8(%rsp), %xmm1
    mov %rbx, %rdi
    call sim_plane
    movsd 16(%rsp), %xmm0
    movsd 24(%rsp), %xmm1
    call sim_sep
    movsd (%rbx), %xmm1
    addsd %xmm0, %xmm1
    movsd %xmm1, 16(%rbx)
    movsd 8(%rbx), %xmm1
    movsd %xmm1, 24(%rbx)
    add $32, %rsp
    pop %rbx
    ret

sim_chain:
    push %rbx
    sub $16, %rsp
    mov %rdi, %rbx
    movsd %xmm0, (%rsp)
    movsd %xmm1, 8(%rsp)
    movsd (%rsp), %xmm0
    movsd 8(%rsp), %xmm1
    mov %rbx, %rdi
    call sim_plane
    movsd negone(%rip), %xmm0
    movsd %xmm0, 16(%rbx)
    movsd zero(%rip), %xmm0
    movsd %xmm0, 24(%rbx)
    movsd one(%rip), %xmm0
    movsd %xmm0, 32(%rbx)
    add $16, %rsp
    pop %rbx
    ret

sim_bond:
    push %rbx
    sub $16, %rsp
    mov %rdi, %rbx
    movsd %xmm0, (%rsp)
    movsd %xmm1, 8(%rsp)
    movsd (%rsp), %xmm0
    addsd one(%rip), %xmm0
    movsd 8(%rsp), %xmm1
    mov %rbx, %rdi
    call sim_plane
    movsd (%rsp), %xmm0
    addsd one(%rip), %xmm0
    movsd 8(%rsp), %xmm1
    subsd one(%rip), %xmm1
    lea 16(%rbx), %rdi
    call sim_plane
    movsd (%rsp), %xmm0
    movsd 8(%rsp), %xmm1
    subsd one(%rip), %xmm1
    lea 32(%rbx), %rdi
    call sim_plane
    movsd (%rsp), %xmm0
    subsd one(%rip), %xmm0
    movsd 8(%rsp), %xmm1
    lea 48(%rbx), %rdi
    call sim_plane
    movsd (%rsp), %xmm0
    subsd one(%rip), %xmm0
    movsd 8(%rsp), %xmm1
    addsd one(%rip), %xmm1
    lea 64(%rbx), %rdi
    call sim_plane
    movsd (%rsp), %xmm0
    movsd 8(%rsp), %xmm1
    addsd one(%rip), %xmm1
    lea 80(%rbx), %rdi
    call sim_plane
    add $16, %rsp
    pop %rbx
    ret

.section .note.GNU-stack, "", @progbits
