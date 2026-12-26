// Beside the Rust crate. Reads the same assembly chain.
// g++ -O2 -o measure measure.cc space.s && ./measure

extern "C" {
void sim_plane(double q, double r, double* xy);
void sim_chain(double q, double r, double* out);
double sim_sep(double u, double n);
}

int main() {
  double xy[2] = {1, 1};
  sim_plane(0, 0, xy);
  if (xy[0] != 0 || xy[1] != 0) return 1;

  double out[5] = {};
  sim_chain(0, 0, out);
  if (out[0] != 0 || out[1] != 0) return 2;
  if (out[2] != -1 || out[3] != 0 || out[4] != 1) return 3;
  if (out[3] - out[2] != 1 || out[4] - out[3] != 1) return 4;

  if (sim_sep(1, 7) != 23) return 5;

  constexpr int records = 1 + 169 + 507 + 3 * 169;
  constexpr int bytes = 44 + records * 32;
  if (records != 1184 || bytes != 37932) return 6;

  constexpr int package = 2097152;
  constexpr int chunk = 65536;
  if (package / chunk != 32) return 7;
  if (169 * 3 != 507) return 8;

  constexpr int witness = 397333;
  if ((2097152 + witness - 1) / witness != 6) return 9;

  constexpr int header = 4 + 4 + 4 + 4 + 2 + 2 + 32 + 32;
  if (header != 84) return 10;

  constexpr int last = 2097152 - 5 * 397333;
  if (last != 110487) return 11;
  if (5 * 397333 + last != 2097152) return 11;

  return 0;
}
