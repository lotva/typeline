#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>

#include <woff2/decode.h>
#include <woff2/encode.h>

extern "C" {

uint8_t* typeline_woff2_compress(const uint8_t* input, uint32_t input_size,
	uint32_t* output_size) {
	if (output_size == nullptr) return nullptr;
	*output_size = 0;
	if (input == nullptr || input_size == 0) return nullptr;

	size_t capacity = woff2::MaxWOFF2CompressedSize(input, input_size);
	if (capacity == 0 || capacity > UINT32_MAX) return nullptr;

	auto* output = static_cast<uint8_t*>(malloc(capacity));
	if (output == nullptr) return nullptr;

	size_t size = capacity;
	if (!woff2::ConvertTTFToWOFF2(input, input_size, output, &size) ||
		size > UINT32_MAX) {
		free(output);
		return nullptr;
	}

	*output_size = static_cast<uint32_t>(size);
	return output;
}

uint8_t* typeline_woff2_decompress(const uint8_t* input, uint32_t input_size,
	uint32_t* output_size) {
	if (output_size == nullptr) return nullptr;
	*output_size = 0;
	if (input == nullptr || input_size == 0) return nullptr;

	size_t size = woff2::ComputeWOFF2FinalSize(input, input_size);
	if (size == 0 || size > UINT32_MAX) return nullptr;

	auto* output = static_cast<uint8_t*>(malloc(size));
	if (output == nullptr) return nullptr;

	if (!woff2::ConvertWOFF2ToTTF(output, size, input, input_size)) {
		free(output);
		return nullptr;
	}

	*output_size = static_cast<uint32_t>(size);
	return output;
}

}
