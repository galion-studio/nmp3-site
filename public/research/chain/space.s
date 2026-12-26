# x86-64 SysV. The preview calls these. Rust owns the lattice and the pixels.
#   sim_plane(q, r, xy)              xy[0]=√3(q+r/2)  xy[1]=1.5 r
#   sim_fold(z, h, phi, out)         *out = z cos φ − h·2.4 sin φ
#   sim_project(x, y, z, yaw, dist, out)   out = (x', y', depth)
#   sim_lambert(nx, ny, nz, out)     *out = max(0, n̂·light̂), light=(0.35, 0.2, 1)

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

.section .text
.globl sim_plane
.globl sim_fold
.globl sim_project
.globl sim_lambert
.type sim_plane, @function
.type sim_fold, @function
.type sim_project, @function
.type sim_lambert, @function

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
